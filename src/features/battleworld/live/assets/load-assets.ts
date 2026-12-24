import type { WebGPURenderer } from 'three/webgpu';

import type { Detail, Shape } from '../../use-screen';
import { loadContainer } from './container';
import { filesForDetail, filesForShape, SHARED_FILES } from './files';
import {
  asDepths,
  asGreyPicture,
  asPicture,
  asPictureAroundPlanet,
  createColorTable,
  createNoise,
  createTextureLoader,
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

export async function loadAssets(
  shape: Shape,
  detail: Detail,
  renderer: WebGPURenderer,
  signal: AbortSignal,
) {
  const { throne, throneBackground, throneDepth } = SHARED_FILES;
  const { cabin, cabinBackground, cabinDepth, lids } = filesForShape(shape);
  const { mantle, veils, gloss, embers, ...surfaces } = filesForDetail(detail);
  const loadTextures = createTextureLoader(renderer, signal);
  const pictures = { throne, throneBackground, cabin, cabinBackground, lids, ...surfaces };

  const [world, story, throneModel, plainPictures, planetPictures, greyPictures, depths] =
    await Promise.all([
      loadContainer<WorldMeta>(SHARED_FILES.world, signal),
      loadContainer<StoryMeta>(filesForShape(shape).story, signal),
      loadContainer<BlenderPicture>(SHARED_FILES.throneModel, signal),
      loadTextures(pictures, asPicture),
      loadTextures({ mantle, veils }, asPictureAroundPlanet),
      loadTextures({ gloss, embers }, asGreyPicture),
      loadTextures({ cabinDepth, throneDepth }, asDepths),
    ]);

  return {
    shape,
    detail,
    world,
    story,
    throneModel,
    textures: {
      ...plainPictures,
      ...planetPictures,
      ...greyPictures,
      ...depths,
      colors: createColorTable(world.bytes('colors')),
      noise: createNoise(world.bytes('noise')),
    },
  };
}

export type Assets = Awaited<ReturnType<typeof loadAssets>>;
