import type { Detail, Shape } from '../../use-screen';

const FOLDER = '/battleworld/live';

export const SHARED_FILES = {
  world: `${FOLDER}/world.bin`,
  throneModel: `${FOLDER}/hall.bin`,
  throne: `${FOLDER}/hall.avif`,
  throneBackground: `${FOLDER}/hallback.avif`,
  throneDepth: `${FOLDER}/halldeep.webp`,
};

export function filesForShape(shape: Shape) {
  const folder = `${FOLDER}/${shape}`;
  return {
    story: `${folder}.bin`,
    cabin: `${folder}/cabin.avif`,
    cabinBackground: `${folder}/cabinback.avif`,
    cabinDepth: `${folder}/cabindeep.webp`,
    lids: `${folder}/lids.avif`,
  };
}

export function filesForDetail(detail: Detail) {
  const folder = `${FOLDER}/${detail}`;
  return {
    atlas: `${folder}/atlas.avif`,
    podcolor: `${folder}/podcolor.avif`,
    podnormal: `${folder}/podnormal.avif`,
    site: `${folder}/site.avif`,
    trench: `${folder}/trench.avif`,
    podsurface: `${folder}/podsurface.avif`,
    podglow: `${folder}/podglow.avif`,
    glass: `${folder}/glass.avif`,
    gloss: `${folder}/gloss.avif`,
    veils: `${folder}/veils.avif`,
    mantle: `${folder}/mantle.avif`,
    embers: `${folder}/embers.avif`,
  };
}
