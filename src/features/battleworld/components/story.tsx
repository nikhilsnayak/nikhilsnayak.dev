'use client';

import {
  motion,
  type MotionValue,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { createContext, type ReactNode, use, useRef } from 'react';

import { useMediaQuery } from '~/hooks/use-media-query';

import { LAST_MOMENT, steadyProgress, STILL_ENDING_FROM } from '../timeline';
import { REDUCED_MOTION, WORDS_BESIDE } from '../use-screen';
import { measurePage, NOT_MEASURED } from './measure-page';

const MomentContext = createContext<MotionValue<number> | null>(null);

export function useMoment() {
  const moment = use(MomentContext);
  if (!moment) throw new Error('useMoment needs a <Story> around it');
  return moment;
}

export function Story({
  backdrop,
  children,
  className,
}: {
  backdrop: ReactNode;
  children: ReactNode;
  className: string;
}) {
  const page = useMotionValue(NOT_MEASURED);
  const wholeScreen = useRef<HTMLDivElement>(null);
  const areWordsBeside = useMediaQuery(WORDS_BESIDE);
  const isStill = useMediaQuery(REDUCED_MOTION);
  const { scrollY } = useScroll();

  const scrolledMoment = useTransform(() => page.get().momentAt(scrollY.get()));
  const smoothMoment = useSpring(scrolledMoment, { stiffness: 140, damping: 30, mass: 0.5 });
  const stillMoment = useTransform<number, number>(scrolledMoment, (moment) =>
    moment < STILL_ENDING_FROM ? 0 : LAST_MOMENT,
  );
  const reachedMoment = isStill ? stillMoment : scrolledMoment;
  const brightnessBehindWords = useTransform(() => {
    const atEnding = steadyProgress(reachedMoment.get(), 'dimmedPictureLightsUp');
    return Math.max(page.get().brightnessAt(scrollY.get()), atEnding);
  });

  const keepMeasured = (element: HTMLDivElement) => {
    const observer = new ResizeObserver(() => {
      if (wholeScreen.current) page.set(measurePage(element, wholeScreen.current));
    });
    observer.observe(element);
    observer.observe(document.documentElement);
    return () => observer.disconnect();
  };

  return (
    <MomentContext value={isStill ? stillMoment : smoothMoment}>
      <div ref={keepMeasured} data-story className={className}>
        <motion.div
          ref={wholeScreen}
          aria-hidden='true'
          className='pointer-events-none fixed inset-x-0 top-0 -z-1 h-lvh w-full print:hidden forced-colors:hidden'
          style={{ opacity: areWordsBeside ? 1 : brightnessBehindWords }}
        >
          {backdrop}
        </motion.div>
        {children}
      </div>
    </MomentContext>
  );
}
