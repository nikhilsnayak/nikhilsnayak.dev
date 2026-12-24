import { attribute, dot, Fn, max, mix, normalize, positionWorld, uniform, vec3 } from 'three/tsl';
import { MeshBasicNodeMaterial } from 'three/webgpu';

import { PLACES_FROM_GROUND_APPEAR, PLACES_FROM_ORBIT_DISAPPEAR, progress } from '../../timeline';
import type { Assets, Place } from '../assets/load-assets';
import type { Frame } from '../frame';
import { SUNLIGHT } from '../shading/colors';
import { frameUniforms } from '../shading/frame-uniforms';
import { facetNormal, ramp, type Vec3 } from '../shading/nodes';
import type { Shading } from '../shading/shading';
import { copyPosition, createCopies, standingOnGround } from './copies';

function isPlaceSeen(seen: Place['seen'], moment: number) {
  if (seen === 'fromGround') return moment >= PLACES_FROM_GROUND_APPEAR;
  if (seen === 'fromOrbit') return moment < PLACES_FROM_ORBIT_DISAPPEAR;
  return true;
}

export function createPlaces({ world }: Assets, shading: Shading) {
  const { toSun, noise, noise3, flattened, dimmed, hazed, firelight } = shading;
  const skyBrightness = uniform(0);
  const wear = uniform(0);

  const stoneNormal = (facet: Vec3) => {
    const roundness = normalize(positionWorld.sub(flattened(copyPosition)));
    return normalize(
      facet
        .mul(0.18)
        .add(roundness.mul(0.8))
        .add(noise3(positionWorld.mul(150)).mul(1.5))
        .add(noise3(positionWorld.mul(520)).mul(1.1)),
    );
  };

  const surfaceOf = (look: Place['look'], outward: Vec3) => {
    const facet = facetNormal();
    if (look === 'stone') {
      const normal = stoneNormal(facet);
      return {
        normal,
        openToSky: dot(normal, outward).mul(0.8).add(0.1).max(0.04),
        broadGrain: 170,
        fineGrain: 560,
        grainContrast: 3,
      };
    }
    return {
      normal: facet,
      openToSky: dot(facet, outward).mul(0.4).add(0.6),
      broadGrain: 24,
      fineGrain: 130,
      grainContrast: 1,
    };
  };

  const createMaterial = (look: Place['look']) => {
    const material = new MeshBasicNodeMaterial();
    material.positionNode = standingOnGround(shading);
    material.colorNode = Fn(() => {
      const outward = normalize(copyPosition);
      const surface = surfaceOf(look, outward);
      const paint = attribute<'vec4'>('paint', 'vec4');
      const lamps = paint.a;

      const inSun = attribute<'float'>('sunlight', 'float');
      const facingSun = max(dot(surface.normal, toSun), 0);
      const sunlight = dimmed(SUNLIGHT.mul(facingSun.mul(inSun)));
      const skylight = mix(vec3(0.07), vec3(1.5, 1.1, 1.25), skyBrightness).mul(surface.openToSky);
      const light = sunlight
        .add(skylight)
        .div(Math.PI)
        .add(firelight(positionWorld, surface.normal));

      const night = max(ramp(dot(outward, toSun), 0.1, -0.14), frameUniforms.dusk);
      const lamplight = lamps.mul(night.mul(0.85).add(0.15)).mul(1.6);

      const broad = noise(positionWorld.mul(surface.broadGrain));
      const fine = noise(positionWorld.mul(surface.fineGrain));
      const grain = broad.mul(0.6).add(fine.mul(0.6)).add(0.4).pow(surface.grainContrast);

      const color = paint.rgb.mul(mix(1, grain, wear));
      return hazed(color.mul(light.mul(lamps.oneMinus().max(0)).add(lamplight)));
    })();
    return material;
  };

  const materials = { stone: createMaterial('stone'), painted: createMaterial('painted') };
  const groups = world.meta.places.map(({ model, look, seen }) => ({
    seen,
    mesh: createCopies(world, {
      model,
      material: materials[look],
      vertexAttributes: ['paint'],
    }),
  }));

  return {
    meshes: groups.map((group) => group.mesh),
    update({ moment }: Frame) {
      skyBrightness.value =
        0.08 +
        0.24 * progress(moment, 'skyStartsToBrighten') +
        0.68 * progress(moment, 'skyFinishesBrightening');
      wear.value = progress(moment, 'placesShowWear');
      for (const { mesh, seen } of groups) mesh.visible = isPlaceSeen(seen, moment);
    },
  };
}
