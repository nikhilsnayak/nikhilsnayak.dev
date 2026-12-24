import { length, modelWorldMatrix, vec4 } from 'three/tsl';
import { BackSide, BoxGeometry } from 'three/webgpu';

import { PLANET_RADIUS } from '../planet/radius';
import { createGlowMaterial } from './glow-material';
import type { Vec3 } from './nodes';
import type { Box } from './ray-march';

export function createMistMaterial() {
  const material = createGlowMaterial('cover');
  material.side = BackSide;
  material.depthTest = false;
  return material;
}

export function createBoxGeometry({ low, high }: Box) {
  const [width, depth, height] = high.map((side, axis) => side - low[axis]);
  const [x, y, z] = high.map((side, axis) => (side + low[axis]) / 2);
  return new BoxGeometry(width, depth, height).translate(x, y, z);
}

export function isUnderground(positionInMesh: Vec3) {
  const positionInWorld = modelWorldMatrix.mul(vec4(positionInMesh, 1)).xyz;
  return length(positionInWorld).lessThan(PLANET_RADIUS + 0.012);
}
