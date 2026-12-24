import { Fn, normalize, positionGeometry, texture, vec3, vec4 } from 'three/tsl';
import { DoubleSide } from 'three/webgpu';

import type { Assets } from '../assets/load-assets';
import { createMesh, RENDER_ORDER } from '../mesh';
import { MAGIC } from '../shading/colors';
import { frameUniforms } from '../shading/frame-uniforms';
import { createGlowMaterial } from '../shading/glow-material';
import { uvFromTop } from '../shading/nodes';
import type { Shading } from '../shading/shading';

type Veil = {
  channel: 'r' | 'g';
  speed: number;
  size: number;
  renderOrder: number;
};

const INNER_VEIL: Veil = {
  channel: 'g',
  speed: 0.05,
  size: 0.885,
  renderOrder: RENDER_ORDER.world.innerVeil,
};
const OUTER_VEIL: Veil = {
  channel: 'r',
  speed: 0.08,
  size: 0.935,
  renderOrder: RENDER_ORDER.world.outerVeil,
};

function createVeilMaterial({ textures }: Assets, { flattened, noise }: Shading, veil: Veil) {
  const material = createGlowMaterial('add');
  material.side = DoubleSide;
  material.positionNode = flattened(positionGeometry);
  material.colorNode = Fn(() => {
    const outward = normalize(positionGeometry);
    const time = frameUniforms.time.mul(veil.speed);
    const sway = noise(outward.mul(3).add(vec3(0, time, 0)))
      .sub(0.5)
      .mul(0.012);
    const spot = uvFromTop().add(sway);
    const line = texture(textures.veils, spot)[veil.channel];
    const pulse = noise(outward.mul(7).sub(vec3(time.mul(2.5), 0, 0)));
    const brightness = line.mul(0.085).mul(pulse.mul(1.6).add(0.2));
    return vec4(MAGIC.mul(brightness), 1);
  })();
  return material;
}

export function createVeils(assets: Assets, shading: Shading) {
  const geometry = assets.world.geometry('veil', ['uv']);
  const meshes = [INNER_VEIL, OUTER_VEIL].map((veil) => {
    const material = createVeilMaterial(assets, shading, veil);
    const mesh = createMesh(geometry, material, veil.renderOrder);
    mesh.scale.setScalar(veil.size);
    return mesh;
  });
  return { meshes };
}
