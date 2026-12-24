import { type BufferGeometry, type Material, Mesh } from 'three/webgpu';

export const RENDER_ORDER = {
  world: {
    podDepth: -1,
    ground: 1,
    mantle: 2,
    innerVeil: 1,
    outerVeil: 2,
    bolts: 3,
    cabinDark: 5,
    inFront: 6,
  },
  mist: {
    plasma: 0,
    dust: 1,
    smoke: 2,
    haze: 3,
  },
} as const;

export function createMesh(geometry: BufferGeometry, material: Material, renderOrder = 0) {
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = renderOrder;
  return mesh;
}
