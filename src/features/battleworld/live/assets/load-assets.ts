import type { WebGPURenderer } from 'three/webgpu';

import type { Detail, Shape } from '../../use-screen';
import { loadContainer } from './container';
import { type Needed, type PictureName, picturesFor, storyFor, THRONE_MODEL, WORLD } from './files';
import {
  createColorTable,
  createEmptyPicture,
  createNoise,
  download,
  fillPicture,
  joinParts,
  type PictureTexture,
  refillNoise,
  unpack,
  uploadPart,
} from './load-textures';

export type Triple = [x: number, y: number, z: number];

export type PictureArea = { left: number; top: number; width: number; height: number };

export type GroundArea = {
  alongStart: number;
  alongEnd: number;
  acrossStart: number;
  acrossEnd: number;
};

export type BlenderPicture = {
  eye: Triple;
  aim: [x: number, y: number, z: number, w: number];
  sides: { left: number; right: number; top: number; bottom: number };
  area: PictureArea;
  depth: { nearest: number; farthest: number };
  backgroundFrom: number;
};

export type Place = {
  model: string;
  look: 'stone' | 'painted';
  seen: 'fromOrbit' | 'fromGround' | 'always';
};

export type Puff = {
  appearsAt: number;
  lasts: number;
  size: number;
  thickness: number;
  start: Triple;
  end: Triple;
  height: number;
};

export type Debris = { model: string; look: 'rock' | 'plate' | 'spark' };

type WorldMeta = {
  boltPoints: number;
  panelLamps: [Triple, Triple];
  places: Place[];
  stones: string[];
};

type StoryMeta = {
  toSun: Triple;
  wreckSize: number;
  tearAt: number;
  puffs: Puff[];
  debris: Debris[];
  cabinView: BlenderPicture & { eyes: PictureArea };
  site: {
    up: Triple;
    along: Triple;
    across: Triple;
    centre: Triple;
    area: GroundArea;
    trench: GroundArea;
  };
};

export function openFiles(shape: Shape, detail: Detail) {
  const pictures = picturesFor(shape, detail);
  const names = Object.keys(pictures) as PictureName[];
  const openPicture = async (name: PictureName) => unpack(await download(pictures[name].light));

  const opened = {
    world: loadContainer<WorldMeta>(WORLD.light),
    story: loadContainer<StoryMeta>(storyFor(shape)),
    throneModel: loadContainer<BlenderPicture>(THRONE_MODEL.light),
    images: Promise.all(names.map(openPicture)),
  };
  // One may fail before anything waits for it, which browsers report as unhandled.
  void Promise.allSettled(Object.values(opened));

  return { shape, detail, pictures, names, ...opened };
}

export type Files = ReturnType<typeof openFiles>;

interface SwapOptions {
  signal: AbortSignal;
  untilStill: () => Promise<void>;
}

interface SharpenOptions extends SwapOptions {
  neededNow: () => Needed;
  onNextSwapped: () => void;
}

export async function loadAssets(files: Files, renderer: WebGPURenderer) {
  const { shape, detail, pictures, names, images } = files;
  const [world, story, throneModel] = await Promise.all([
    files.world,
    files.story,
    files.throneModel,
  ]);

  const emptyPictures = names.map((name) => [name, createEmptyPicture(pictures[name].kind)]);
  const textures = {
    ...(Object.fromEntries(emptyPictures) as Record<PictureName, PictureTexture>),
    colors: createColorTable(world.bytes('colors')),
    noise: createNoise(world.bytes('noise')),
  };

  const sharpened = new Set<string>();
  const keepLight = () => null;

  const openSharp = (needed: Needed, signal: AbortSignal) => {
    const [light, shapes] =
      needed === 'first' ? [world, WORLD.sharp] : [throneModel, THRONE_MODEL.sharp];
    const waiting = names.filter(
      (name) => pictures[name].needed === needed && !sharpened.has(name),
    );
    return {
      light,
      shapes: {
        file: shapes,
        opened: sharpened.has(shapes) ? null : loadContainer(shapes, signal).catch(keepLight),
      },
      pictures: waiting.map((name) => ({
        name,
        opened: Promise.all(pictures[name].sharp.map((file) => download(file, signal))).catch(
          keepLight,
        ),
      })),
    };
  };

  type SharpFiles = ReturnType<typeof openSharp>;

  const untilOpened = ({ shapes, pictures }: SharpFiles) =>
    Promise.all([shapes.opened, ...pictures.map(({ opened }) => opened)]);

  const swapPictures = async (
    { pictures: opening }: SharpFiles,
    { signal, untilStill }: SwapOptions,
  ) => {
    for (const { name, opened } of opening) {
      const files = await opened;
      if (!files) continue;

      const parts: PictureTexture[] = [];
      for (const picture of files) {
        await untilStill();
        const image = await unpack(picture);
        await untilStill();
        signal.throwIfAborted();
        parts.push(uploadPart(pictures[name].kind, image, renderer));
      }
      await untilStill();
      signal.throwIfAborted();
      joinParts(textures[name], parts, renderer);
      sharpened.add(name);
    }
  };

  const swapShapes = async ({ light, shapes }: SharpFiles, { signal, untilStill }: SwapOptions) => {
    const sharp = await shapes.opened;
    if (!sharp) return;
    for (const [name, geometry] of light.geometries) {
      if (!sharp.has(`${name}.index`)) continue;
      await untilStill();
      signal.throwIfAborted();
      sharp.refill(name, geometry);
    }
    if (sharp.has('noise')) refillNoise(textures.noise, sharp.bytes('noise'));
    sharpened.add(shapes.file);
  };

  const swap = (files: SharpFiles, options: SwapOptions) =>
    Promise.all([swapPictures(files, options), swapShapes(files, options)]);

  return {
    shape,
    detail,
    world,
    story,
    throneModel,
    textures,
    async fillPictures(signal: AbortSignal) {
      const opened = await images;
      signal.throwIfAborted();
      names.forEach((name, index) => fillPicture(textures[name], opened[index], renderer));
    },
    async sharpen(options: SharpenOptions) {
      const first = openSharp('first', options.signal);
      const later = untilOpened(first).then(() => openSharp('later', options.signal));
      await options.untilStill();
      const [next, rest] = options.neededNow() === 'later' ? [later, first] : [first, later];
      await swap(await next, options);
      options.signal.throwIfAborted();
      options.onNextSwapped();
      await swap(await rest, options);
    },
  };
}

export type Assets = Awaited<ReturnType<typeof loadAssets>>;
