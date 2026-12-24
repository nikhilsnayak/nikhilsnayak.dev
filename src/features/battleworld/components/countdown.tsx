'use client';

import { motion } from 'motion/react';
import { Fragment, type ReactNode, useId, useState, useSyncExternalStore } from 'react';

import { dotMatrix } from '~/components/dot-matrix';

import { COUNTDOWN_HEIGHT, COUNTDOWN_WIDTH, DOT } from './countdown-size';
import { DIGIT_GLYPHS } from './digit-glyphs';

const SECRET_WARS_RELEASE_IN_INDIA = Date.parse('2027-12-17T00:00:00+05:30');

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const FACE_WIDTH = 5 * DOT;
const FACE_HEIGHT = 8 * DOT;
const GAP_WIDTH = DOT;
const COLON_WIDTH = 5 * DOT;
const FACE_TOP = (COUNTDOWN_HEIGHT - 7 * DOT) / 2;

const DEGREES_PER_NOTCH = 36;
const RADIUS = scaled(FACE_HEIGHT / 2 / Math.tan(Math.PI / 10));
const AXLE = `50% 50% calc(-1 * ${RADIUS})`;

function scaled(units: number) {
  return `${(units / COUNTDOWN_WIDTH) * 100}cqw`;
}

type WheelSpec = {
  notchesAt: (secondsLeft: number) => number;
  digitAt: (notch: number) => number;
};

const upToNine = (notch: number) => notch % 10;
const upToFive = (notch: number) => notch % 6;

function tensOfHours(secondsLeft: number) {
  const daysLeft = Math.floor(secondsLeft / DAY);
  const tensLeftToday = Math.floor((secondsLeft % DAY) / (10 * HOUR));
  return daysLeft * 3 + tensLeftToday;
}

const DAYS: WheelSpec[] = [
  { notchesAt: (seconds) => Math.floor(seconds / (100 * DAY)), digitAt: upToNine },
  { notchesAt: (seconds) => Math.floor(seconds / (10 * DAY)), digitAt: upToNine },
  { notchesAt: (seconds) => Math.floor(seconds / DAY), digitAt: upToNine },
];
const HOURS: WheelSpec[] = [
  { notchesAt: tensOfHours, digitAt: (notch) => notch % 3 },
  { notchesAt: (seconds) => Math.floor(seconds / HOUR), digitAt: (notch) => (notch % 24) % 10 },
];
const MINUTES: WheelSpec[] = [
  { notchesAt: (seconds) => Math.floor(seconds / (10 * MINUTE)), digitAt: upToFive },
  { notchesAt: (seconds) => Math.floor(seconds / MINUTE), digitAt: upToNine },
];
const SECONDS: WheelSpec[] = [
  { notchesAt: (seconds) => Math.floor(seconds / 10), digitAt: upToFive },
  { notchesAt: (seconds) => seconds, digitAt: upToNine },
];

const WHEEL_PITCH = FACE_WIDTH + GAP_WIDTH;

function afterUnit(x: number, wheels: WheelSpec[]) {
  return x + wheels.length * WHEEL_PITCH - GAP_WIDTH + COLON_WIDTH;
}

const HOURS_AT = afterUnit(0, DAYS);
const MINUTES_AT = afterUnit(HOURS_AT, HOURS);
const SECONDS_AT = afterUnit(MINUTES_AT, MINUTES);

const UNITS = [
  { label: 'days', x: 0, wheels: DAYS },
  { label: 'hours', x: HOURS_AT, wheels: HOURS },
  { label: 'minutes', x: MINUTES_AT, wheels: MINUTES },
  { label: 'seconds', x: SECONDS_AT, wheels: SECONDS },
];

function subscribeToClock(onChange: () => void) {
  const timer = setInterval(onChange, 200);
  return () => clearInterval(timer);
}

function getSecondsLeft() {
  const milliseconds = SECRET_WARS_RELEASE_IN_INDIA - Date.now();
  return Math.max(0, Math.ceil(milliseconds / 1000));
}

function useSecondsLeft() {
  return useSyncExternalStore(subscribeToClock, getSecondsLeft, () => undefined);
}

function Wheel({
  x,
  notches,
  digitAt,
}: {
  x: number;
  notches: number;
  digitAt: WheelSpec['digitAt'];
}) {
  const [firstNotch] = useState(notches);
  const angle = (notches - firstNotch) * DEGREES_PER_NOTCH;
  const visibleNotches = [notches - 1, notches, notches + 1, notches + 2].filter(
    (notch) => notch >= 0,
  );

  return (
    <motion.div
      className='absolute transform-3d'
      style={{
        left: scaled(x),
        top: scaled(FACE_TOP),
        width: scaled(FACE_WIDTH),
        height: scaled(FACE_HEIGHT),
        transformOrigin: AXLE,
      }}
      initial={false}
      animate={{ rotateX: [null, angle - 4, angle + 1.5, angle] }}
      transition={{
        duration: 0.55,
        times: [0, 0.5, 0.75, 1],
        ease: ['easeIn', 'easeOut', 'easeInOut'],
      }}
    >
      {visibleNotches.map((notch) => {
        const faceAngle = (firstNotch - notch) * DEGREES_PER_NOTCH;
        return (
          <svg
            key={notch}
            viewBox={`0 0 ${FACE_WIDTH} ${FACE_HEIGHT}`}
            className='wheel-face fill-foreground absolute -top-full -left-full size-[300%] backface-hidden'
            style={{
              // Browsers paint moving layers at 1x, so the face is drawn at 3x and shrunk.
              transform: `translateZ(calc(-1 * ${RADIUS})) rotateX(${faceAngle}deg) translateZ(${RADIUS}) scale(calc(1 / 3))`,
              backgroundSize: '20% 12.5%',
            }}
          >
            {dotMatrix([DIGIT_GLYPHS[digitAt(notch)]])}
          </svg>
        );
      })}
    </motion.div>
  );
}

function Spacer({ x, dots, children }: { x: number; dots: 1 | 5; children?: ReactNode }) {
  return [-1, 0, 1].map((notch) => (
    <svg
      key={notch}
      viewBox={`0 0 ${dots * DOT} ${FACE_HEIGHT}`}
      className='wheel-face absolute backface-hidden'
      style={{
        left: scaled(x),
        top: scaled(FACE_TOP),
        width: scaled(dots * DOT),
        height: scaled(FACE_HEIGHT),
        transform: `rotateX(${-notch * DEGREES_PER_NOTCH}deg)`,
        transformOrigin: AXLE,
        backgroundSize: `${100 / dots}% 12.5%`,
      }}
    >
      {notch === 0 && children}
    </svg>
  ));
}

function Colon({ x }: { x: number }) {
  const goldId = useId();
  return (
    <Spacer x={x} dots={5}>
      <radialGradient id={goldId} cx='0.36' cy='0.3' r='0.75'>
        <stop stopColor='#fffaea' />
        <stop offset='0.3' stopColor='#ecd09a' />
        <stop offset='0.65' stopColor='#b98d4c' />
        <stop offset='1' stopColor='#6b4720' />
      </radialGradient>
      <circle cx='20' cy='20' r='3.4' fill={`url(#${goldId})`} />
      <circle cx='20' cy='36' r='3.4' fill={`url(#${goldId})`} />
    </Spacer>
  );
}

export function Countdown() {
  const secondsLeft = useSecondsLeft();
  const isKnown = secondsLeft !== undefined;

  return (
    <div className='@container'>
      <p className='sr-only'>{isKnown && `${Math.floor(secondsLeft / DAY)} days`}</p>
      <div aria-hidden='true'>
        <div className='gold-rail' />
        <div
          className='wheels relative overflow-hidden'
          style={{ height: scaled(COUNTDOWN_HEIGHT), perspective: scaled(900) }}
        >
          {UNITS.map((unit, unitIndex) => (
            <Fragment key={unit.label}>
              {unitIndex > 0 && <Colon x={unit.x - COLON_WIDTH} />}
              {unit.wheels.map(({ notchesAt, digitAt }, wheelIndex) => {
                const x = unit.x + wheelIndex * WHEEL_PITCH;
                return (
                  <Fragment key={x}>
                    {wheelIndex > 0 && <Spacer x={x - GAP_WIDTH} dots={1} />}
                    {isKnown && <Wheel x={x} notches={notchesAt(secondsLeft)} digitAt={digitAt} />}
                  </Fragment>
                );
              })}
            </Fragment>
          ))}
        </div>
        <div className='gold-rail' />
        <div className='text-muted-foreground relative mt-3 h-4 font-mono text-[11px] sm:text-xs'>
          {UNITS.map(({ label, x }) => (
            <span key={label} className='absolute' style={{ left: scaled(x) }}>
              {label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
