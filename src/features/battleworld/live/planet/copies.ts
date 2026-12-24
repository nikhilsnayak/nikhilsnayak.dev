import { attribute, positionLocal } from 'three/tsl';
import {
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three/webgpu';

import type { Assets } from '../assets/load-assets';
import type { Shading } from '../shading/shading';

export const copyPosition = attribute<'vec3'>('copyPosition', 'vec3');

export function standingOnGround({ flattened }: Shading) {
  const fromCopyPosition = positionLocal.sub(copyPosition);
  return flattened(copyPosition).add(fromCopyPosition);
}

export function createCopies(
  world: Assets['world'],
  {
    model,
    material,
    vertexAttributes = [],
    copyAttributes = [],
  }: {
    model: string;
    material: Material;
    vertexAttributes?: string[];
    copyAttributes?: string[];
  },
) {
  const ofCopies = (name: string) => world.table(`${model}.copies.${name}`).data;
  const positions = ofCopies('position');
  const rotations = ofCopies('rotation');
  const sizes = ofCopies('size');

  const geometry = world.geometry(model, vertexAttributes);
  geometry.setAttribute('copyPosition', new InstancedBufferAttribute(positions, 3));
  for (const name of ['sunlight', ...copyAttributes]) {
    geometry.setAttribute(name, new InstancedBufferAttribute(ofCopies(name), 1));
  }

  const mesh = new InstancedMesh(geometry, material, sizes.length);

  const matrix = new Matrix4();
  const position = new Vector3();
  const rotation = new Quaternion();
  const scale = new Vector3();
  sizes.forEach((size, copy) => {
    position.fromArray(positions, copy * 3);
    rotation.fromArray(rotations, copy * 4);
    scale.setScalar(size);
    mesh.setMatrixAt(copy, matrix.compose(position, rotation, scale));
  });
  return mesh;
}
