import {
  CubeTexture,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
} from 'three/webgpu';

import type { Assets } from '../assets/load-assets';

const DARK = [0.004, 0.005, 0.007];
const CLOUD = [0.16, 0.19, 0.24];
const SHARPEST_SIZE = 64;
const ROUGHER_SIZES = [32, 16, 8, 4, 2, 1];

export function createReflections({ world }: Assets) {
  const steps = world.bytes('reflections');
  let next = 0;
  let cloudShare = 0;

  const readSide = (size: number) => {
    const pixels = new Uint16Array(size * size * 4);
    for (let pixel = 0; pixel < pixels.length; pixel += 4) {
      cloudShare = (cloudShare + steps[next++]) % 256;
      DARK.forEach((dark, channel) => {
        const light = dark + (CLOUD[channel] - dark) * (cloudShare / 255);
        pixels[pixel + channel] = DataUtils.toHalfFloat(light);
      });
      pixels[pixel + 3] = DataUtils.toHalfFloat(1);
    }
    return new DataTexture(pixels, size, size, RGBAFormat, HalfFloatType);
  };
  const readSides = (size: number) => Array.from({ length: 6 }, () => readSide(size));

  const reflections = new CubeTexture(readSides(SHARPEST_SIZE));
  reflections.mipmaps = ROUGHER_SIZES.map((size) => new CubeTexture(readSides(size)));
  reflections.format = RGBAFormat;
  reflections.type = HalfFloatType;
  reflections.magFilter = LinearFilter;
  reflections.minFilter = LinearMipmapLinearFilter;
  reflections.generateMipmaps = false;
  // Already blurred per roughness, so three.js doesn't have to.
  reflections.isPMREMTexture = true;
  reflections.needsUpdate = true;
  return reflections;
}
