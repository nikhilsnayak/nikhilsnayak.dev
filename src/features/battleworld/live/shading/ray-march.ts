import {
  cameraPosition,
  dot,
  float,
  interleavedGradientNoise,
  Loop,
  max,
  min,
  modelWorldMatrixInverse,
  normalize,
  positionGeometry,
  screenCoordinate,
  sqrt,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';

import type { Triple } from '../assets/load-assets';
import { frameUniforms } from './frame-uniforms';
import type { Scalar, Vec2, Vec3 } from './nodes';

export type Ray = { from: Vec3; direction: Vec3 };

export type Box = { low: Triple; high: Triple };

export function lineOfSight(): Ray {
  const from = varying(modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz);
  const direction = normalize(positionGeometry.sub(from));
  return { from, direction };
}

export function throughBox({ from, direction }: Ray, { low, high }: Box) {
  const toLow = vec3(...low)
    .sub(from)
    .div(direction);
  const toHigh = vec3(...high)
    .sub(from)
    .div(direction);
  const near = min(toLow, toHigh);
  const far = max(toLow, toHigh);
  const enters = max(max(near.x, near.y), max(near.z, 0));
  const leaves = min(far.x, min(far.y, far.z));
  const span = vec2(enters, leaves).toVar();
  span.x.greaterThan(span.y).discard();
  return span;
}

export function throughBall({ from, direction }: Ray, radius: number) {
  const middle = dot(from, direction).negate();
  const missedBy = dot(from, from).sub(middle.mul(middle));
  const inside = float(radius ** 2).sub(missedBy);
  inside.lessThan(0).discard();
  const half = sqrt(max(inside, 0));
  return vec2(max(middle.sub(half), 0), middle.add(half));
}

function jitter() {
  const shift = frameUniforms.time.mul(60).fract().mul(64);
  return interleavedGradientNoise(screenCoordinate.xy.add(shift));
}

export function march(
  { from, direction }: Ray,
  { span, steps }: { span: Vec2; steps: number },
  visit: (positionInMesh: Vec3, stride: Scalar) => void,
) {
  const stride = span.y.sub(span.x).div(steps).toVar();
  const travelled = span.x.add(stride.mul(jitter())).toVar();
  Loop(steps, () => {
    visit(from.add(direction.mul(travelled)).toVar(), stride);
    travelled.addAssign(stride);
  });
}
