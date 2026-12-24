import type { Detail, Shape } from '../../use-screen';

const SHARP = '/battleworld/live';
const LIGHT = `${SHARP}/light`;

export type PictureKind = 'colors' | 'colorsAroundPlanet' | 'grey' | 'depths';
export type Needed = 'first' | 'later';
export type Picture = { light: string; sharp: string[]; kind: PictureKind; needed: Needed };

const bothVersions = (file: string) => ({ light: `${LIGHT}/${file}`, sharp: `${SHARP}/${file}` });

export const WORLD = bothVersions('world.bin');
export const THRONE_MODEL = bothVersions('hall.bin');

export function storyFor(shape: Shape) {
  return `${SHARP}/${shape}.bin`;
}

export function picturesFor(shape: Shape, detail: Detail) {
  const inOnePart = (name: string, size = detail) => [`${SHARP}/${size}/${name}.avif`];
  const inQuarters = (name: string) =>
    detail === 'full'
      ? [1, 2, 3, 4].map((part) => `${SHARP}/full/${name}-${part}.avif`)
      : inOnePart(name);
  const flight = (
    name: string,
    kind: PictureKind,
    needed: Needed,
    sharp = inOnePart(name),
  ): Picture => ({ light: `${LIGHT}/${name}.avif`, sharp, kind, needed });
  const ending = (file: string, kind: PictureKind): Picture => ({
    light: `${LIGHT}/${file}`,
    sharp: [`${SHARP}/${file}`],
    kind,
    needed: 'later',
  });

  return {
    atlas: flight('atlas', 'colors', 'first', inQuarters('atlas')),
    podcolor: flight('podcolor', 'colors', 'first', inQuarters('podcolor')),
    podnormal: flight('podnormal', 'colors', 'first', inOnePart('podnormal', 'half')),
    podsurface: flight('podsurface', 'colors', 'first', inOnePart('podsurface', 'half')),
    podglow: flight('podglow', 'colors', 'first'),
    mantle: flight('mantle', 'colorsAroundPlanet', 'first'),
    veils: flight('veils', 'colorsAroundPlanet', 'first'),
    gloss: flight('gloss', 'grey', 'first'),
    site: flight('site', 'colors', 'later', inQuarters('site')),
    trench: flight('trench', 'colors', 'later'),
    glass: flight('glass', 'colors', 'later'),
    embers: flight('embers', 'grey', 'later'),
    cabin: ending(`${shape}/cabin.avif`, 'colors'),
    cabinBackground: ending(`${shape}/cabinback.avif`, 'colors'),
    cabinDepth: ending(`${shape}/cabindeep.webp`, 'depths'),
    lids: ending(`${shape}/lids.avif`, 'colors'),
    throne: ending('hall.avif', 'colors'),
    throneBackground: ending('hallback.avif', 'colors'),
    throneDepth: ending('halldeep.webp', 'depths'),
  };
}

export type PictureName = keyof ReturnType<typeof picturesFor>;
