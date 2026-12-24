import { clamp, min, normalize, positionWorld, texture, uv, vec2 } from 'three/tsl';
import type { Node, Texture } from 'three/webgpu';

import type { PictureArea } from '../assets/load-assets';

export type Scalar = Node<'float'>;
export type Vec2 = Node<'vec2'>;
export type Vec3 = Node<'vec3'>;
export type Vec4 = Node<'vec4'>;
export type Condition = Node<'bool'>;

export function ramp(value: Scalar, start: number, end: number) {
  const share = clamp(value.sub(start).div(end - start), 0, 1);
  return share.mul(share).mul(share.mul(-2).add(3));
}

export function decodeLight(encoded: Vec3) {
  return encoded.mul(encoded).mul(2);
}

export function bakedLight(picture: Texture, spot: Vec2) {
  return decodeLight(texture(picture, spot).rgb);
}

export function uvFromTop() {
  return uv().flipY();
}

export function spotInArea(spot: Vec2, { left, top, width, height }: PictureArea) {
  return spot.sub(vec2(left, top)).div(vec2(width, height));
}

export function distanceToEdge(spot: Vec2) {
  const horizontal = min(spot.x, spot.x.oneMinus());
  const vertical = min(spot.y, spot.y.oneMinus());
  return min(horizontal, vertical);
}

export function facetNormal() {
  return normalize(positionWorld.dFdx().cross(positionWorld.dFdy()));
}
