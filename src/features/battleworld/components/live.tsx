'use client';

import dynamic from 'next/dynamic';
import { Suspense } from 'react';

import { ErrorBoundary } from '~/components/error-boundary';

import { TALL_SCREEN } from '../use-screen';

const LiveCanvas = dynamic(() => import('../live/live-canvas').then((module) => module.LiveCanvas));

function OpeningPicture() {
  return (
    <picture className='opening-picture mix-blend-plus-lighter transition-[opacity,visibility] duration-700 peer-data-drawn:invisible peer-data-drawn:opacity-0'>
      <source media={TALL_SCREEN} srcSet='/battleworld/opening-tall.avif' />
      <img src='/battleworld/opening-wide.avif' alt='' fetchPriority='high' />
    </picture>
  );
}

export function Live() {
  return (
    <>
      <ErrorBoundary fallback={null}>
        <Suspense>
          <LiveCanvas />
        </Suspense>
      </ErrorBoundary>
      <OpeningPicture />
    </>
  );
}
