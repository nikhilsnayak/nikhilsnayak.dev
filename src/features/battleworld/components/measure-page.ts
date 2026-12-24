import { transform } from 'motion/react';

import { LAST_MOMENT } from '../timeline';

const BRIGHTNESS_BEHIND_WORDS = 0.32;
const READING_AREA = { top: 0.15, bottom: 0.82 };
const FADE_SCREENS = 0.12;

function measureMoments(page: HTMLElement, screenHeight: number) {
  const lastScroll = document.documentElement.scrollHeight - screenHeight;
  const stops = [...page.querySelectorAll<HTMLElement>('[data-moment]')].map((section) => {
    const { top, height } = section.getBoundingClientRect();
    const scrollToCentre = top + window.scrollY + (height - screenHeight) / 2;
    return {
      scroll: Math.min(scrollToCentre, lastScroll - 1),
      moment: Number(section.dataset.moment),
    };
  });

  return transform(
    [0, ...stops.map((stop) => stop.scroll), lastScroll],
    [0, ...stops.map((stop) => stop.moment), LAST_MOMENT],
  );
}

function measureBrightness(page: HTMLElement, screenHeight: number) {
  const readingTop = READING_AREA.top * screenHeight;
  const readingBottom = READING_AREA.bottom * screenHeight;
  const blocks = page.querySelectorAll(
    'header > *, [data-moment]:not([data-keeps-picture-bright])',
  );
  const words = [...blocks].map((block) => {
    const { top, bottom } = block.getBoundingClientRect();
    return { top: top + window.scrollY, bottom: bottom + window.scrollY };
  });

  return (scroll: number) => {
    const distances = words.map(({ top, bottom }) => {
      const below = top - scroll - readingBottom;
      const above = scroll + readingTop - bottom;
      return Math.max(below, above);
    });
    const nearest = Math.min(...distances);
    const betweenWords = transform(
      nearest,
      [0, screenHeight * FADE_SCREENS],
      [BRIGHTNESS_BEHIND_WORDS, 1],
    );
    const onFirstScreen = transform(scroll, [0, screenHeight * 0.5], [1, BRIGHTNESS_BEHIND_WORDS]);
    return Math.max(betweenWords, onFirstScreen);
  };
}

type MeasuredPage = {
  momentAt: (scroll: number) => number;
  brightnessAt: (scroll: number) => number;
};

export const NOT_MEASURED: MeasuredPage = {
  momentAt: () => 0,
  brightnessAt: () => 1,
};

export function measurePage(page: HTMLElement, wholeScreen: HTMLElement): MeasuredPage {
  const heightWithoutAddressBar = wholeScreen.clientHeight;
  return {
    momentAt: measureMoments(page, heightWithoutAddressBar),
    brightnessAt: measureBrightness(page, heightWithoutAddressBar),
  };
}
