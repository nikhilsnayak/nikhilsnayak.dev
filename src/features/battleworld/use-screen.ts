import { useMediaQuery } from '~/hooks/use-media-query';

// globals.css has the same query, as the words-beside variant.
export const WORDS_BESIDE = '(min-width: 1280px) and (aspect-ratio > 4/5)';

const TALL_SCREEN = '(aspect-ratio <= 4/5)';

const HALF_DETAIL_SCREEN = `${TALL_SCREEN} or (height <= 500px) or (pointer: coarse)`;

export const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

export const HAS_MOUSE = '(hover: hover)';

export type Shape = 'wide' | 'tall';
export type Detail = 'full' | 'half';

export function useShape(): Shape | undefined {
  const isTall = useMediaQuery(TALL_SCREEN);
  if (isTall === undefined) return undefined;
  return isTall ? 'tall' : 'wide';
}

export function useDetail(): Detail | undefined {
  const isHalf = useMediaQuery(HALF_DETAIL_SCREEN);
  if (isHalf === undefined) return undefined;
  return isHalf ? 'half' : 'full';
}
