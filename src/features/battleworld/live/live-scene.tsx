'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { type MotionValue, useMotionValueEvent } from 'motion/react';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

import { useMediaQuery } from '~/hooks/use-media-query';

import { HAS_MOUSE, WORDS_BESIDE } from '../use-screen';
import type { Files } from './assets/load-assets';
import { loadStage, type Stage } from './stage';

const SCREEN_CENTRE = { x: 0, y: 0 };

export function LiveScene({
  openFiles,
  moment,
  isStill,
  onDraw,
}: {
  openFiles: () => Files;
  moment: MotionValue<number>;
  isStill: boolean;
  onDraw: () => void;
}) {
  const renderer = useThree((state) => state.renderer);
  const invalidate = useThree((state) => state.invalidate);
  const setError = useThree((state) => state.setError);
  const areWordsBeside = useMediaQuery(WORDS_BESIDE) ?? false;
  const hasMouse = useMediaQuery(HAS_MOUSE) ?? false;
  const { resolvedTheme } = useTheme();
  const [stage, setStage] = useState<Stage>();

  useEffect(() => {
    const leaving = new AbortController();
    const { signal } = leaving;
    if (stage) {
      Promise.all([stage.compileRest(signal), stage.sharpen(signal)]).then(
        () => invalidate(),
        () => {},
      );
    } else {
      loadStage({
        files: openFiles(),
        renderer,
        momentNow: () => moment.get(),
        signal,
        onFailure: setError,
      }).then(setStage, (error: Error) => {
        if (!signal.aborted) setError(error);
      });
    }
    return () => leaving.abort();
  }, [stage, openFiles, renderer, moment, invalidate, setError]);

  useFrame(
    ({ size, viewport, pointer }, secondsSinceLastFrame) => {
      if (!stage) return;

      const screen = {
        width: size.width,
        height: size.height,
        pixelRatio: viewport.dpr,
        areWordsBeside,
        theme: resolvedTheme === 'light' ? 'light' : 'dark',
        pointer: hasMouse ? pointer : SCREEN_CENTRE,
      } as const;

      if (stage.getReady({ moment: moment.get(), screen }) === 'preparing') {
        invalidate();
        return;
      }

      stage.draw({
        moment: moment.get(),
        delta: isStill ? 0 : secondsSinceLastFrame,
        screen,
      });
      onDraw();
      if (!isStill) invalidate();
    },
    { phase: 'render' },
  );

  useMotionValueEvent(moment, 'change', () => invalidate());
  useEffect(
    () => invalidate(),
    [invalidate, stage, moment, isStill, resolvedTheme, areWordsBeside],
  );

  return null;
}
