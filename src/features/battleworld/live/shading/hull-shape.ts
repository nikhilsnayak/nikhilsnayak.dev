import { abs, clamp, positionWorld, pow, vec4 } from 'three/tsl';

import { frameUniforms } from './frame-uniforms';
import type { Vec3 } from './nodes';

export function isInHull(positionOnPod: Vec3, scale = 1) {
  const { x, y, z } = positionOnPod;
  const towardsNose = clamp(x.add(0.4).div(1.5), 0, 1);
  const taper = pow(towardsNose, 2.6).oneMinus().max(0.0001);
  const radius = pow(taper, 0.42).mul(0.54);
  const sideways = pow(abs(y), 2.7);
  const upwards = pow(abs(z).div(0.74), 2.7);
  const fromMiddle = pow(sideways.add(upwards), 1 / 2.7);
  return fromMiddle.lessThan(radius.mul(scale)).and(x.greaterThan(-1.06)).and(x.lessThan(1.1));
}

export function discardInsideCabin() {
  const positionOnPod = frameUniforms.worldToPod.mul(vec4(positionWorld, 1)).xyz;
  const isInCabin = isInHull(positionOnPod)
    .and(positionOnPod.x.greaterThan(-0.5))
    .and(positionOnPod.x.lessThan(0.8));
  const hasCrashed = frameUniforms.glassBreak.greaterThan(0.5);
  hasCrashed.and(isInCabin).discard();
}
