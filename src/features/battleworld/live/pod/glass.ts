import {
  abs,
  clamp,
  dot,
  Fn,
  max,
  mix,
  normalize,
  normalView,
  positionViewDirection,
  positionWorld,
  pow,
  reflectVector,
  texture,
  uniform,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import { DoubleSide } from 'three/webgpu';

import type { Assets } from '../assets/load-assets';
import type { Frame } from '../frame';
import { createMesh, RENDER_ORDER } from '../mesh';
import { frameUniforms } from '../shading/frame-uniforms';
import { createGlowMaterial } from '../shading/glow-material';
import { ramp } from '../shading/nodes';
import type { Shading } from '../shading/shading';
import { crushedPosition } from './crushed-position';

export function createGlass({ world, textures }: Assets, { toSun }: Shading) {
  const sunOnPod = uniform(1);
  const material = createGlowMaterial('cover');
  material.side = DoubleSide;
  material.positionNode = crushedPosition();
  material.colorNode = Fn(() => {
    const damage = texture(textures.glass, uv()).rgb.toVar();
    const broken = frameUniforms.glassBreak;
    const isMissing = damage.b.mul(broken).greaterThan(0.5);
    isMissing.discard();
    const crack = damage.r.mul(broken);
    const dirt = damage.g.mul(broken.mul(0.7).add(0.15));

    const facing = abs(dot(normalView, positionViewDirection));
    const edge = pow(facing.oneMinus(), 4).mul(0.85).add(0.05);

    const outward = normalize(positionWorld);
    const planetGlow = vec3(0.25, 0.42, 0.8).mul(ramp(dot(reflectVector, outward), 0.55, -0.1));
    const eveningGlow = vec3(0.34, 0.24, 0.5);
    const daylight = sunOnPod.mul(0.8).add(0.06);
    const surroundings = mix(planetGlow, eveningGlow, frameUniforms.dusk).mul(daylight);
    const sunSpot = pow(max(dot(reflectVector, toSun), 0), 500)
      .mul(sunOnPod)
      .mul(frameUniforms.dusk.oneMinus());

    const light = surroundings
      .mul(edge)
      .add(vec3(9, 8.4, 7.6).mul(sunSpot))
      .add(surroundings.mul(crack.mul(0.18).add(dirt.mul(0.05))))
      .add(vec3(0.5, 0.05, 0.03).mul(crack.mul(frameUniforms.alarm).mul(0.35)));
    const opacity = edge.mul(0.4).add(crack.mul(0.3)).add(dirt.mul(0.18)).add(0.05);
    return vec4(light, clamp(opacity, 0, 1));
  })();

  const geometry = world.geometry('glass', ['uv', 'normal', 'dent']);
  const mesh = createMesh(geometry, material, RENDER_ORDER.world.inFront);
  return {
    mesh,
    update(frame: Frame) {
      mesh.visible = frame.phase !== 'cabin';
      sunOnPod.value = frame.sunOnPod;
    },
  };
}
