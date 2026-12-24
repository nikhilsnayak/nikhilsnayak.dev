'use client';

import { Canvas, type DefaultRendererProps } from '@react-three/fiber';
import { useState } from 'react';
import { WebGPURenderer } from 'three/webgpu';

import { useMediaQuery } from '~/hooks/use-media-query';

import { useMoment } from '../components/story';
import { type Detail, REDUCED_MOTION, type Shape, useDetail, useShape } from '../use-screen';
import { type Files, openFiles } from './assets/load-assets';
import { LiveScene } from './live-scene';

const MAX_PIXEL_RATIO = { full: 1.75, half: 2 };
const SOFTWARE_RENDERERS = /swiftshader|llvmpipe|basic render/i;

const adapter = globalThis.navigator?.gpu?.requestAdapter();

function hasGraphicsCard() {
  const context = document.createElement('canvas').getContext('webgl2');
  if (!context) return false;

  const details = context.getExtension('WEBGL_debug_renderer_info');
  if (!details) return true;

  const name = String(context.getParameter(details.UNMASKED_RENDERER_WEBGL));
  return !SOFTWARE_RENDERERS.test(name);
}

async function createRenderer({ canvas }: DefaultRendererProps) {
  // Older Android phones only offer a reduced WebGPU, where three.js writes invalid shadow shaders.
  const hasFullWebGPU = Boolean(await adapter);
  const renderer = new WebGPURenderer({
    canvas: canvas as HTMLCanvasElement,
    antialias: false,
    alpha: true,
    depth: false,
    forceWebGL: !hasFullWebGPU,
  });
  renderer.shadowMap.enabled = true;
  renderer.setClearColor(0x000000, 0);
  return renderer;
}

function createStory(shape: Shape, detail: Detail) {
  let files: Files | undefined;
  const openFilesOnce = () => (files ??= openFiles(shape, detail));

  return {
    openFiles: openFilesOnce,
    createRenderer: (props: DefaultRendererProps) => {
      // Any earlier, and the last script of React Three Fiber would queue behind these downloads.
      openFilesOnce();
      return createRenderer(props);
    },
  };
}

function StoryCanvas({ shape, detail }: { shape: Shape; detail: Detail }) {
  const [canDraw] = useState(hasGraphicsCard);
  if (!canDraw) throw new Error('No graphics card to draw the story with');

  const [story] = useState(() => createStory(shape, detail));
  const moment = useMoment();
  const isStill = useMediaQuery(REDUCED_MOTION) ?? false;
  const [isDrawn, setIsDrawn] = useState(false);

  return (
    <Canvas
      dpr={[1, MAX_PIXEL_RATIO[detail]]}
      renderer={story.createRenderer}
      frameloop='demand'
      eventSource={document.body}
      eventPrefix='client'
      data-drawn={isDrawn || undefined}
      className='peer opacity-0 transition-opacity duration-700 data-drawn:opacity-100'
    >
      <LiveScene
        openFiles={story.openFiles}
        moment={moment}
        isStill={isStill}
        onDraw={() => setIsDrawn(true)}
      />
    </Canvas>
  );
}

export function LiveCanvas() {
  const shape = useShape();
  const detail = useDetail();
  if (!shape || !detail) return null;
  return <StoryCanvas key={`${shape} ${detail}`} shape={shape} detail={detail} />;
}
