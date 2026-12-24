import { Break, dot, exp, float, If, length, mat3, pow, vec3, vec4 } from 'three/tsl';

import { SUNLIGHT } from '../shading/colors';
import { type Condition, ramp, type Scalar, type Vec2, type Vec3 } from '../shading/nodes';
import { march, type Ray } from '../shading/ray-march';
import type { Shading } from '../shading/shading';

export function siteDirections({ siteAxes }: Shading) {
  const { alongSlide, acrossSlide, up } = siteAxes;
  return {
    toWorld: mat3(alongSlide, acrossSlide, up),
    fromWorld: (direction: Vec3) =>
      vec3(dot(direction, alongSlide), dot(direction, acrossSlide), dot(direction, up)),
  };
}

export const PUFF_RADIUS = 1.35;

export function puffDensity({ noise }: Shading, position: Vec3, drift: Scalar) {
  const drifted = position.add(vec3(0.6, 0.3, -0.7).mul(drift));
  const broad = noise(drifted.mul(1.9)).mul(0.72);
  const fineStrength = 0.28;
  const reachWith = (fine: Scalar) => broad.add(fine).mul(2.3).sub(0.52);
  const fromMiddle = length(position).toVar();

  const density = float(0).toVar();
  If(fromMiddle.lessThan(reachWith(float(fineStrength))), () => {
    const fine = noise(drifted.mul(5.7).add(3)).mul(fineStrength);
    density.assign(pow(ramp(reachWith(fine).sub(fromMiddle), 0, 0.6), 1.5));
  });
  return density;
}

type Cloud = {
  span: Vec2;
  steps: number;
  tint: Vec3;
  sunReach: number;
  densityAt: (position: Vec3) => Scalar;
  isEmptyAt: (position: Vec3) => Condition;
};

export function cloudColor(shading: Shading, ray: Ray, cloud: Cloud) {
  const { span, steps, tint, sunReach, densityAt, isEmptyAt } = cloud;
  const toSun = siteDirections(shading).fromWorld(shading.toSun);
  const light = vec3(0).toVar();
  const visibility = float(1).toVar();

  march(ray, { span, steps: shading.raySteps(steps) }, (position, stride) => {
    If(visibility.lessThanEqual(0.01), () => {
      Break();
    });
    If(isEmptyAt(position).not(), () => {
      const density = densityAt(position).toVar();
      If(density.greaterThan(0.003), () => {
        const kept = exp(density.mul(stride).negate());
        const towardsSun = position.add(toSun.mul(sunReach * 0.6));
        const inTheWay = densityAt(towardsSun).mul(sunReach * 1.2);
        const sunlight = shading
          .dimmed(SUNLIGHT)
          .mul(exp(inTheWay.negate()).add(0.05))
          .mul(tint)
          .div(4 * Math.PI);
        light.addAssign(sunlight.mul(visibility).mul(kept.oneMinus()).mul(1.25));
        visibility.mulAssign(kept);
      });
    });
  });
  return vec4(light, visibility.oneMinus());
}
