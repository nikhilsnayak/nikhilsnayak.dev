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
  type WebGPURenderer,
} from 'three/webgpu';

async function download(file: string, signal: AbortSignal) {
  const response = await fetch(file, { signal });
  if (!response.ok) throw new Error(`Could not load ${file}`);
  return response.blob();
}

export function createTextureLoader(renderer: WebGPURenderer, signal: AbortSignal) {
  let lastUpload: Promise<unknown> = Promise.resolve();

  const upload = async (picture: Blob, prepare: (texture: Texture) => void) => {
    signal.throwIfAborted();
    const image = await createImageBitmap(picture, {
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none',
    });
    const texture = new Texture(image);
    texture.flipY = false;
    texture.needsUpdate = true;
    prepare(texture);
    renderer.initTexture(texture);
    image.close();
    return texture;
  };

  const uploadInTurn = (picture: Blob, prepare: (texture: Texture) => void) => {
    const uploaded = lastUpload.then(() => upload(picture, prepare));
    lastUpload = uploaded;
    return uploaded;
  };

  return async <Name extends string>(
    files: Record<Name, string>,
    prepare: (texture: Texture) => void,
  ) => {
    const names = Object.keys(files) as Name[];
    const textures = await Promise.all(
      names.map(async (name) => {
        const picture = await download(files[name], signal);
        return [name, await uploadInTurn(picture, prepare)];
      }),
    );
    return Object.fromEntries(textures) as Record<Name, Texture>;
  };
}

export function asPicture(texture: Texture) {
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 8;
}

export function asPictureAroundPlanet(texture: Texture) {
  asPicture(texture);
  texture.wrapS = RepeatWrapping;
}

export function asGreyPicture(texture: Texture) {
  asPicture(texture);
  texture.format = RedFormat;
}

export function asDepths(texture: Texture) {
  texture.format = RedFormat;
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  texture.generateMipmaps = false;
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

export function createNoise(bytes: Uint8Array<ArrayBuffer>) {
  const noise = createCube(bytes, 64, RedFormat);
  noise.wrapS = RepeatWrapping;
  noise.wrapT = RepeatWrapping;
  noise.wrapR = RepeatWrapping;
  return noise;
}
