import {
  clamp,
  float,
  Fn,
  If,
  max,
  mix,
  saturate,
  saturation,
  screenSize,
  screenUV,
  smoothstep,
  uniform,
  vec3,
  vec4,
} from 'three/tsl';

import { progress, steadyProgress } from '../../timeline';
import type { Shape } from '../../use-screen';
import type { Frame } from '../frame';
import type { Vec3, Vec4 } from '../shading/nodes';

const PATH = {
  wide: { travel: 0.705, start: 0.14, lean: 0.14 },
  tall: { travel: 0.64, start: 0.1, lean: 0.07 },
};

const DARK_BELOW = {
  wide: { from: 0.7, to: 0.9, strength: 0.92 },
  tall: { from: 0.34, to: 0.48, strength: 0.8 },
};

const BLACK_BESIDE_WORDS = 0.08;
const LUMA = vec3(0.3, 0.59, 0.11);

export function createBlade(shape: Shape) {
  const { travel, start, lean } = PATH[shape];
  const throneUncovered = uniform(0);
  const lightTheme = uniform(0);
  const pageDark = uniform(0);
  const wordsBeside = uniform(0);

  const pixelsPastBlade = () => {
    const isWide = shape === 'wide';
    const ahead = isWide ? screenUV.x : screenUV.y;
    const sideways = isWide ? screenUV.y : screenUV.x;
    const length = isWide ? screenSize.x : screenSize.y;
    const bladeAt = throneUncovered.mul(travel).sub(start);
    return ahead.sub(bladeAt).add(sideways.mul(lean)).mul(length);
  };

  const darkenedBelow = (throneSide: Vec4) => {
    const rich = saturate(saturation(throneSide.rgb, float(1.45), LUMA));
    const { from, to, strength } = DARK_BELOW[shape];
    const dark = smoothstep(from, to, screenUV.y).mul(strength);
    return vec4(rich.mul(dark.oneMinus()), 1);
  };

  const clearOfWords = (podSide: Vec4) => {
    const extraSpace = lightTheme.mul(pageDark.oneMinus()).mul(0.24);
    const awayFromWords = smoothstep(extraSpace.add(BLACK_BESIDE_WORDS), 0.62, screenUV.x);
    const passedWords = smoothstep(0.38, 0.5, screenUV.x).mul(throneUncovered);
    const visible = max(awayFromWords, passedWords, wordsBeside.oneMinus());
    return vec4(podSide.rgb.mul(visible), max(podSide.a.mul(visible), pageDark));
  };

  const goldAt = (): Vec3 => mix(vec3(0.93, 0.82, 0.6), vec3(0.42, 0.28, 0.13), screenUV.y);

  return {
    reveal: (podSide: Vec4, throneSide: Vec4) =>
      Fn(() => {
        const past = pixelsPastBlade();
        const thickness = screenSize.y.mul(0.0055);
        const bladeShare = clamp(past.add(0.5), 0, 1);
        const podShare = clamp(past.sub(thickness).add(0.5), 0, 1).toVar();
        const color = vec4(0).toVar();
        If(podShare.lessThan(1), () => {
          color.assign(mix(darkenedBelow(throneSide), vec4(goldAt(), 1), bladeShare));
        });
        If(podShare.greaterThan(0), () => {
          color.assign(mix(color, clearOfWords(podSide), podShare));
        });
        return color;
      })(),
    extent() {
      const end = throneUncovered.value * travel - start;
      return { start: end - lean, end, black: wordsBeside.value * BLACK_BESIDE_WORDS };
    },
    update({ moment, screen }: Frame) {
      lightTheme.value = screen.theme === 'light' ? 1 : 0;
      wordsBeside.value = screen.areWordsBeside ? 1 : 0;
      pageDark.value = progress(moment, 'pageDarkens');
      throneUncovered.value = steadyProgress(moment, 'bladeCrosses');
    },
  };
}

export type Blade = ReturnType<typeof createBlade>;
