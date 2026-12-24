import { cameraPosition, Fn, length, normalize, positionGeometry, uniform, vec3 } from 'three/tsl';
import { IcosahedronGeometry, Vector3 } from 'three/webgpu';

import type { Assets, Puff } from '../assets/load-assets';
import type { Frame } from '../frame';
import { createMesh, RENDER_ORDER } from '../mesh';
import { PLANET_RADIUS } from '../planet/radius';
import { createMistMaterial } from '../shading/mist';
import type { Vec3 } from '../shading/nodes';
import { throughBall } from '../shading/ray-march';
import type { Shading } from '../shading/shading';
import { cloudColor, PUFF_RADIUS, puffDensity, siteDirections } from './cloud';

const TINT = vec3(0.36, 0.3, 0.23);

function createPuff(puff: Puff, shading: Shading, geometry: IcosahedronGeometry) {
  const start = new Vector3(...puff.start);
  const end = new Vector3(...puff.end);
  const centre = uniform(new Vector3());
  const radius = uniform(1);
  const strength = uniform(0);
  const drift = uniform(0);
  const { toWorld, fromWorld } = siteDirections(shading);
  const onPlanet = (position: Vec3) => toWorld.mul(position).mul(radius).add(centre);

  const material = createMistMaterial();
  material.positionNode = onPlanet(positionGeometry);
  material.colorNode = Fn(() => {
    const from = fromWorld(cameraPosition.sub(centre).div(radius)).toVar();
    const direction = normalize(positionGeometry.sub(from)).toVar();
    const ray = { from, direction };
    return cloudColor(shading, ray, {
      span: throughBall(ray, PUFF_RADIUS),
      steps: 22,
      tint: TINT,
      sunReach: 0.45,
      densityAt: (position) => puffDensity(shading, position, drift).mul(strength),
      isEmptyAt: (position) => length(onPlanet(position)).lessThan(PLANET_RADIUS + 0.016),
    });
  })();

  const mesh = createMesh(geometry, material, RENDER_ORDER.mist.dust);
  return {
    mesh,
    update({ moment, time }: Frame) {
      const age = (moment - puff.appearsAt) / puff.lasts;
      mesh.visible = age >= 0 && age < 1;
      if (!mesh.visible) return;

      const burst = 1 - Math.exp(-age * 5.5);
      const thinning = (1 - age) ** 1.6;
      radius.value = puff.size * (0.22 + 0.78 * burst);
      strength.value = 5.5 * puff.thickness * thinning;
      drift.value = age * 1.3 + puff.appearsAt * 50 + time * 0.05;
      const rise = puff.height + radius.value * 0.35 + 0.02 * age;
      centre.value.lerpVectors(start, end, age);
      centre.value.setLength(centre.value.length() + rise);
    },
  };
}

export function createDust({ story }: Assets, shading: Shading) {
  const roomForFlatSides = 1.05;
  const geometry = new IcosahedronGeometry(PUFF_RADIUS * roomForFlatSides, 3);
  const puffs = story.meta.puffs.map((puff) => createPuff(puff, shading, geometry));
  return {
    meshes: puffs.map((puff) => puff.mesh),
    update(frame: Frame) {
      for (const puff of puffs) puff.update(frame);
    },
  };
}
