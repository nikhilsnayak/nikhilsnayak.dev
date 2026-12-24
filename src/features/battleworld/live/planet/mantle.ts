import { equirectUV, float, Fn, normalize, positionGeometry, texture, vec3 } from 'three/tsl';
import { MeshBasicNodeMaterial } from 'three/webgpu';

import type { Assets } from '../assets/load-assets';
import { createMesh, RENDER_ORDER } from '../mesh';
import { frameUniforms } from '../shading/frame-uniforms';
import { decodeLight } from '../shading/nodes';
import type { Shading } from '../shading/shading';

export function createMantle({ world, textures }: Assets, { flattened, noise }: Shading) {
  const material = new MeshBasicNodeMaterial();
  material.positionNode = flattened(positionGeometry);
  material.colorNode = Fn(() => {
    const outward = normalize(positionGeometry);
    const glow = decodeLight(
      texture(textures.mantle, equirectUV(outward.xzy).flipY()).level(float(1)).rgb,
    );
    const drift = vec3(0, 0, frameUniforms.time.mul(0.12));
    const pulse = noise(outward.mul(5).add(drift)).sub(0.5).mul(2.2).add(1.1);
    return glow.mul(pulse).mul(0.34);
  })();

  return { mesh: createMesh(world.geometry('mantle'), material, RENDER_ORDER.world.mantle) };
}
