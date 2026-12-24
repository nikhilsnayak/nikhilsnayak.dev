import type { CSSProperties } from 'react';

import { Countdown } from './countdown';
import { COUNTDOWN_HEIGHT, COUNTDOWN_WIDTH } from './countdown-size';

const halfCountdownHeight = {
  '--half-countdown': `calc(${COUNTDOWN_HEIGHT / COUNTDOWN_WIDTH / 2} * min(100vw - 3rem, 30rem))`,
} as CSSProperties;

export function SecretWars() {
  return (
    <div
      data-moment={2.6}
      data-keeps-picture-bright
      className='mx-auto h-[150svh] max-w-120 motion-reduce:h-auto'
    >
      <section
        aria-labelledby='secret-wars-heading'
        className='dark words-beside:before:-inset-x-48 words-beside:before:-inset-y-24 words-beside:before:bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--background)_82%,transparent)_45%,transparent)] words-beside:before:mask-none sticky top-[calc(50svh-3rem-var(--half-countdown))] before:absolute before:-top-16 before:-right-24 before:-bottom-10 before:-left-24 before:-z-1 before:bg-[linear-gradient(transparent,color-mix(in_oklch,var(--background)_78%,transparent)_28%_84%,transparent)] motion-reduce:relative motion-reduce:top-auto sm:before:mask-r-from-60% sm:before:mask-l-from-80%'
        style={halfCountdownHeight}
      >
        <div className='mb-6 flex items-baseline justify-between gap-4'>
          <h2 id='secret-wars-heading' className='text-3xl tracking-tight sm:text-4xl'>
            Secret Wars
          </h2>
          <time dateTime='2027-12-17' className='section-label'>
            dec 17, 2027
          </time>
        </div>
        <Countdown />
      </section>
    </div>
  );
}
