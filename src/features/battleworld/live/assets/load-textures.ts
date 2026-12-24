import {
  Data3DTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NearestFilter,
  type PixelFormat,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  Texture,
  TextureSource,
  Vector2,
  type WebGPURenderer,
} from 'three/webgpu';

import type { PictureKind } from './files';

export async function download(file: string, signal?: AbortSignal) {
  const response = await fetch(file, { signal });
  if (!response.ok) throw new Error(`Could not load ${file}`);
  return response.blob();
}

export function unpack(picture: Blob) {
  return createImageBitmap(picture, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

function asPicture(texture: Texture) {
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 8;
}

function asPictureAroundPlanet(texture: Texture) {
  asPicture(texture);
  texture.wrapS = RepeatWrapping;
}

function asGreyPicture(texture: Texture) {
  asPicture(texture);
  texture.format = RedFormat;
}

function asDepths(texture: Texture) {
  texture.format = RedFormat;
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  texture.generateMipmaps = false;
}

const PREPARE: Record<PictureKind, (texture: Texture) => void> = {
  colors: asPicture,
  colorsAroundPlanet: asPictureAroundPlanet,
  grey: asGreyPicture,
  depths: asDepths,
};

export type PictureTexture = Texture<{ width: number; height: number }>;

export function createEmptyPicture(kind: PictureKind) {
  const texture: PictureTexture = new Texture();
  texture.flipY = false;
  PREPARE[kind](texture);
  return texture;
}

export function fillPicture(texture: PictureTexture, image: ImageBitmap, renderer: WebGPURenderer) {
  // The graphics card keeps the old size until the texture is disposed.
  texture.dispose();
  texture.image = image;
  texture.needsUpdate = true;
  renderer.initTexture(texture);
}

export function uploadPart(kind: PictureKind, image: ImageBitmap, renderer: WebGPURenderer) {
  const part = createEmptyPicture(kind);
  part.generateMipmaps = false;
  const { width, height } = image;
  fillPicture(part, image, renderer);
  image.close();
  // A closed image has no size, and joining needs one.
  part.image = { width, height };
  return part;
}

export function joinParts(
  texture: PictureTexture,
  parts: PictureTexture[],
  renderer: WebGPURenderer,
) {
  const perRow = Math.sqrt(parts.length);
  const [{ width, height }] = parts;

  texture.dispose();
  texture.source = new TextureSource({ width: width * perRow, height: height * perRow });
  // Reserves the space on the graphics card without uploading anything.
  texture.source.dataReady = false;
  texture.needsUpdate = true;
  parts.forEach((part, index) => {
    texture.mipmapsAutoUpdate = index === parts.length - 1;
    const position = new Vector2((index % perRow) * width, Math.floor(index / perRow) * height);
    renderer.copyTextureToTexture(part, texture, null, position);
    part.dispose();
  });
}

function createCube(bytes: Uint8Array<ArrayBuffer>, size: number, format: PixelFormat) {
  const cube = new Data3DTexture(bytes, size, size, size);
  cube.format = format;
  cube.minFilter = LinearFilter;
  cube.magFilter = LinearFilter;
  cube.needsUpdate = true;
  return cube;
}

export const COLOR_STEPS = 33;

export function createColorTable(bytes: Uint8Array<ArrayBuffer>) {
  return createCube(bytes, COLOR_STEPS, RGBAFormat);
}

const noiseSize = (bytes: Uint8Array) => Math.round(Math.cbrt(bytes.length));

export function createNoise(bytes: Uint8Array<ArrayBuffer>) {
  const noise = createCube(bytes, noiseSize(bytes), RedFormat);
  noise.wrapS = RepeatWrapping;
  noise.wrapT = RepeatWrapping;
  noise.wrapR = RepeatWrapping;
  return noise;
}

export function refillNoise(noise: Data3DTexture, bytes: Uint8Array<ArrayBuffer>) {
  const size = noiseSize(bytes);
  noise.dispose();
  noise.image = { data: bytes, width: size, height: size, depth: size };
  noise.needsUpdate = true;
}
