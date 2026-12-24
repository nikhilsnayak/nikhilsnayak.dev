import { float, Fn, If, length, max, uniform, vec2, vec3 } from 'three/tsl';
import { Matrix4, Vector3 } from 'three/webgpu';

import { progress } from '../../timeline';
import type { Assets } from '../assets/load-assets';
import type { Frame } from '../frame';
import { createMesh, RENDER_ORDER } from '../mesh';
import { createBoxGeometry, createMistMaterial, isUnderground } from '../shading/mist';
import { ramp, type Scalar, type Vec3 } from '../shading/nodes';
import { type Box, lineOfSight, throughBox } from '../shading/ray-march';
import type { Shading } from '../shading/shading';
import { cloudColor } from './cloud';

const BOX: Box = { low: [-2.2, -3, -0.1], high: [5, 3, 5.9] };
const TINT = vec3(0.115, 0.105, 0.1);

function blownAway(height: Scalar) {
  return height.mul(height).mul(0.055);
}

export function createSmoke({ story }: Assets, shading: Shading) {
  const { noise } = shading;
  const { wreckSize, site } = story.meta;
  const thickness = uniform(0);
  const rise = uniform(0);

  const densityAt = (position: Vec3) => {
    const height = max(position.z, 0);
    const risen = position.sub(vec3(0, 0, rise.mul(9)));
    const bendX = noise(risen.mul(1.1)).mul(1.5).sub(0.75).mul(height).mul(0.42);
    const bendY = noise(risen.mul(1.7).add(9)).mul(1.1).sub(0.55).mul(height).mul(0.35);
    const x = position.x.sub(blownAway(height)).sub(bendX);
    const y = position.y.sub(bendY);
    const fromMiddle = length(vec2(x, y)).div(height.mul(0.3).add(0.22));
    const billowsWith = (noiseValue: Scalar) => noiseValue.mul(1.7).sub(0.05);

    const density = float(0).toVar();
    If(fromMiddle.lessThan(billowsWith(float(1))), () => {
      const billows = billowsWith(noise(risen.mul(2.7)));
      const thinning = ramp(position.z, 5.8, 1.2).div(height.mul(0.8).add(1));
      density.assign(
        ramp(billows.sub(fromMiddle), 0, 0.75)
          .mul(ramp(position.z, -0.1, 0.15))
          .mul(thinning)
          .mul(thickness),
      );
    });
    return density;
  };

  const isEmptyAt = (position: Vec3) => {
    const height = max(position.z, 0);
    const fromMiddle = length(position.xy.sub(vec2(blownAway(height), 0)));
    const widest = height.mul(0.85).add(0.35);
    return fromMiddle.greaterThan(widest).or(isUnderground(position));
  };

  const material = createMistMaterial();
  material.colorNode = Fn(() => {
    const ray = lineOfSight();
    return cloudColor(shading, ray, {
      span: throughBox(ray, BOX),
      steps: 44,
      tint: TINT,
      sunReach: 0.4,
      densityAt,
      isEmptyAt,
    });
  })();

  const mesh = createMesh(createBoxGeometry(BOX), material, RENDER_ORDER.mist.smoke);
  mesh.scale.setScalar(1.3 * wreckSize);
  const up = new Vector3(...site.up);
  const along = new Vector3(...site.along);
  const across = new Vector3(...site.across);
  mesh.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(along, across, up));

  return {
    mesh,
    update({ moment, time, flightPoint, isWreckFireVisible }: Frame) {
      const cleared = progress(moment, 'smokeClears');
      mesh.visible = isWreckFireVisible;
      mesh.position.copy(flightPoint.smoke.position);
      thickness.value = 123.5 * wreckSize * progress(moment, 'smokeRises') * (1 - cleared);
      rise.value = moment * 1.6 + time * 0.035;
    },
  };
}
