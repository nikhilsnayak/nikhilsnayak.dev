import {
  abs,
  attribute,
  float,
  Fn,
  If,
  max,
  min,
  mix,
  normalGeometry,
  normalize,
  normalLocal,
  normalMap,
  output,
  positionGeometry,
  pow,
  select,
  texture,
  uniform,
  vec3,
  vec4,
} from 'three/tsl';
import {
  DoubleSide,
  Group,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  type WebGPURenderer,
} from 'three/webgpu';

import { progress } from '../../timeline';
import type { Assets } from '../assets/load-assets';
import type { Placement } from '../flight-path';
import type { Frame } from '../frame';
import { createMesh, RENDER_ORDER } from '../mesh';
import { CABIN_DARK } from '../shading/colors';
import { frameUniforms } from '../shading/frame-uniforms';
import { isInHull } from '../shading/hull-shape';
import { ramp, uvFromTop } from '../shading/nodes';
import type { Shading } from '../shading/shading';
import type { CabinPicture } from './cabin-picture';
import { crushedPosition } from './crushed-position';
import { createReflections } from './reflections';

const JET_COLOR = vec3(0.42, 0.75, 1);
const EMBER_COLOR = vec3(1, 0.2, 0.025);

function createDamage() {
  return { tear: uniform(0), fire: uniform(0) };
}
type Damage = ReturnType<typeof createDamage>;

function createHullGlow({ textures }: Assets, { noise }: Shading, { fire }: Damage) {
  const paint = texture(textures.podcolor, uvFromTop()).rgb;
  const glow = texture(textures.podglow, uvFromTop());

  const engines = Fn(() => {
    const engineShare = select(positionGeometry.x.greaterThan(-0.7), 0, 1);
    return JET_COLOR.mul(frameUniforms.thrust.mul(5)).mul(glow.r.mul(engineShare));
  })();

  const embers = Fn(() => {
    const color = vec3(0).toVar();
    const heat = glow.g.mul(fire).toVar();
    If(heat.greaterThan(0), () => {
      const drift = vec3(0, 0, frameUniforms.time.mul(0.25));
      const smoulder = pow(noise(positionGeometry.mul(9).add(drift)), 3);
      color.assign(EMBER_COLOR.mul(heat).mul(smoulder).mul(18));
    });
    return color;
  })();

  const panels = Fn(() => {
    const alarmPanelShare = ramp(paint.g, 0.34, 0.24);
    const brightness = mix(float(0.3), frameUniforms.alarm.mul(0.9), alarmPanelShare);
    return paint.mul(paint).mul(glow.b).mul(brightness);
  })();

  return engines.add(embers).add(panels).toVar();
}

function createHullMaterial(
  assets: Assets,
  shading: Shading,
  damage: Damage,
  picture: CabinPicture,
  renderer: WebGPURenderer,
) {
  const { textures, story } = assets;
  const paint = texture(textures.podcolor, uvFromTop()).rgb;
  const surface = texture(textures.podsurface, uvFromTop());
  const occlusion = surface.r;
  const roughness = surface.g;
  const metalness = surface.b;

  const material = new MeshStandardNodeMaterial({ side: DoubleSide });
  material.envMap = createReflections(renderer);

  material.positionNode = Fn(() => {
    const normalTurn = attribute<'vec3'>('normalTurn', 'vec3');
    normalLocal.assign(normalize(normalGeometry.add(normalTurn.mul(frameUniforms.hullCrush))));
    return crushedPosition();
  })();
  material.normalNode = normalMap(texture(textures.podnormal, uvFromTop()));

  material.colorNode = Fn(() => {
    const fromTear = abs(positionGeometry.x.sub(story.meta.tearAt));
    const raggedEdge = shading.noise(positionGeometry.mul(7)).sub(0.5).mul(0.34);
    const scorch = ramp(fromTear.add(raggedEdge), 0.32, 0.02).mul(damage.tear).mul(0.85);
    const shade = occlusion.mul(occlusion).mul(0.9).add(0.1);
    return paint.mul(paint).mul(shade).mul(scorch.oneMinus());
  })();
  material.roughnessNode = roughness;
  const sootShare = ramp(paint.g, 0.09, 0.06);
  material.metalnessNode = max(metalness, sootShare);
  material.aoNode = occlusion;

  const glow = createHullGlow(assets, shading, damage);
  material.emissiveNode = glow;

  const isIndoors = isInHull(positionGeometry, 0.93);
  const daylight = select(isIndoors, frameUniforms.hullCrush.mul(0.6).oneMinus(), 1);
  const brightestSurface = 0.85;
  const light = min(output.rgb.mul(daylight), glow.add(brightestSurface));
  material.outputNode = vec4(picture.onCabin(crushedPosition(), light), output.a);
  return material;
}

function createCabinMaterial(picture: CabinPicture) {
  const material = new MeshBasicNodeMaterial({ side: DoubleSide });
  material.positionNode = crushedPosition();
  material.colorNode = picture.onCabin(crushedPosition(), CABIN_DARK);
  return material;
}

function createDepthMaterial() {
  const material = new MeshBasicNodeMaterial({
    side: DoubleSide,
    colorWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  material.positionNode = crushedPosition();
  return material;
}

function placeOn(object: Group, { position, rotation }: Placement, size: number) {
  object.position.copy(position);
  object.quaternion.copy(rotation);
  object.scale.setScalar(size);
}

export function createHull(
  assets: Assets,
  shading: Shading,
  picture: CabinPicture,
  renderer: WebGPURenderer,
) {
  const damage = createDamage();
  const hullMaterial = createHullMaterial(assets, shading, damage, picture, renderer);
  const cabinMaterial = createCabinMaterial(picture);
  const depthMaterial = createDepthMaterial();

  const createPiece = (name: 'front' | 'tail' | 'fin') => {
    const geometry = assets.world.geometry(name, ['uv', 'normal', 'dent', 'normalTurn']);
    const surface = createMesh(geometry, hullMaterial);
    surface.castShadow = true;
    const depth = createMesh(geometry, depthMaterial, RENDER_ORDER.world.podDepth);
    return { surface, group: new Group().add(depth, surface) };
  };
  const front = createPiece('front');
  const tail = createPiece('tail');
  const fin = createPiece('fin');

  return {
    front: front.group,
    tail: tail.group,
    fin: fin.group,
    update({ moment, flightPoint, phase, fire }: Frame) {
      damage.tear.value = progress(moment, 'hullTears');
      damage.fire.value = fire;
      placeOn(front.group, flightPoint.front, flightPoint.podSize);
      placeOn(tail.group, flightPoint.tail, flightPoint.podSize);
      placeOn(fin.group, flightPoint.fin, flightPoint.podSize);
      for (const { surface } of [front, tail, fin]) {
        surface.material = phase === 'cabin' ? cabinMaterial : hullMaterial;
      }
    },
  };
}
