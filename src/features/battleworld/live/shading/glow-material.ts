import {
  CustomBlending,
  MeshBasicNodeMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ZeroFactor,
} from 'three/webgpu';

const BLENDING = {
  cover: { blendDst: OneMinusSrcAlphaFactor },
  add: { blendDst: OneFactor, blendSrcAlpha: ZeroFactor },
};

export function createGlowMaterial(blending: keyof typeof BLENDING) {
  return new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    ...BLENDING[blending],
  });
}
