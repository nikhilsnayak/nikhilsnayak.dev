'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { Suspense } from 'react';

import { ErrorBoundary } from '~/components/error-boundary';

import { useShape } from '../use-screen';

const LiveCanvas = dynamic(() => import('../live/live-canvas').then((module) => module.LiveCanvas));

function StillPicture() {
  const shape = useShape() ?? 'wide';

  return (
    <Image
      src={`/battleworld/still-${shape}.webp`}
      alt=''
      fill
      unoptimized
      className='still-picture object-cover'
    />
  );
}

export function Live() {
  return (
    <ErrorBoundary fallback={<StillPicture />}>
      <Suspense>
        <LiveCanvas />
      </Suspense>
    </ErrorBoundary>
  );
}
