import { Scene, type WebGPURenderer } from 'three/webgpu';

import { LAST_MOMENT, progress, shareTakenOver } from '../timeline';
import { createAdaptiveSharpness } from './adaptive-sharpness';
import { type Assets, type Files, loadAssets } from './assets/load-assets';
import { createComposition } from './composition';
import { createCrash } from './crash/crash';
import { createFlightCamera } from './flight-camera';
import { createFrames, type Instant, type ScenePart } from './frame';
import { createLights } from './lights';
import { createPlanet } from './planet/planet';
import { createPod } from './pod/pod';
import { reportLoggedErrors, reportLostGraphics } from './report-failures';
import { updateFrameUniforms } from './shading/frame-uniforms';
import { createShading } from './shading/shading';
import { createBlade } from './throne/blade';
import { createThroneRoom } from './throne/throne-room';

const REHEARSED_MOMENTS = {
  falling: 1.5,
  landing: 1.8,
  burningWreck: 2.02,
  enteringCabin: 2.45,
  ending: LAST_MOMENT,
};
const ANY_SCREEN: Instant['screen'] = {
  width: 16,
  height: 9,
  pixelRatio: 1,
  areWordsBeside: false,
  theme: 'dark',
  pointer: { x: 0, y: 0 },
};
const LONGEST_STEP_SECONDS = 0.1;
const NEAR_OPENING_UNTIL = 0.5;
const SAME_AS_PICTURE_UNTIL = 0.005;
const STILL_AFTER_MS = 150;

function createStage(assets: Assets, renderer: WebGPURenderer) {
  const frames = createFrames(assets);
  const shading = createShading(assets);

  const flightCamera = createFlightCamera(assets);
  const lights = createLights(assets);
  const planet = createPlanet(assets, shading, lights.sun);
  const pod = createPod(assets, shading);
  const crash = createCrash(assets, shading, flightCamera.camera);
  const throneRoom = createThroneRoom(assets);
  const blade = createBlade(assets.shape);
  const parts: ScenePart[] = [lights, planet, pod, crash, throneRoom, blade];

  const world = new Scene();
  world.add(lights.object, planet.object, pod.object, crash.object);
  const mist = new Scene();
  mist.add(pod.mist, crash.mist);

  for (const scene of [world, mist, throneRoom.scene]) {
    scene.traverse((object) => {
      // Materials move vertices, so three.js would cull with the wrong bounds.
      object.frustumCulled = false;
    });
  }

  const composition = createComposition({
    assets,
    renderer,
    world,
    mist,
    camera: flightCamera.camera,
    throneRoom,
    blade,
  });

  const sharpness = createAdaptiveSharpness();
  const momentsToCompile = Object.values(REHEARSED_MOMENTS);
  const rehearsals: number[] = [];
  let time = 0;
  let startedNearOpening: boolean | undefined;
  const firstDraw = Promise.withResolvers<void>();
  let phase: 'notDrawn' | 'drawing' | 'covered' | 'ready' = 'notDrawn';
  let lastMovedAt = 0;
  let lastMoment = 0;
  let isNextSwapped = false;

  const place = (instant: Instant) => {
    time += instant.delta;
    const frame = frames.at(instant, time);
    updateFrameUniforms(frame);
    flightCamera.update(frame);
    for (const part of parts) part.update(frame);
  };

  const show = (instant: Instant) => {
    place(instant);
    composition.render();
  };

  const compile = (moment: number, signal: AbortSignal) => {
    place({ moment, delta: 0, screen: ANY_SCREEN });
    return composition.compile(signal);
  };

  const noticeMovement = (moment: number) => {
    const isTakingOver = shareTakenOver(time) < 1;
    const hasMoved = Math.abs(moment - lastMoment) > 0.0001;
    if (isTakingOver || hasMoved) lastMovedAt = performance.now();
    lastMoment = moment;
  };

  const isStill = () => performance.now() - lastMovedAt > STILL_AFTER_MS;

  const untilStill = async () => {
    do {
      await new Promise(requestAnimationFrame);
    } while (!isStill());
  };

  return {
    compile,
    async compileRest(signal: AbortSignal) {
      await firstDraw.promise;
      while (momentsToCompile.length > 0) {
        const [moment] = momentsToCompile;
        await compileInTurn(renderer, () => compile(moment, signal));
        signal.throwIfAborted();
        rehearsals.push(moment);
        momentsToCompile.shift();
      }
    },
    async sharpen(signal: AbortSignal) {
      await firstDraw.promise;
      await assets.sharpen({
        signal,
        untilStill,
        neededNow: () => (progress(lastMoment, 'siteAppears') > 0 ? 'later' : 'first'),
        onNextSwapped: () => {
          isNextSwapped = true;
        },
      });
    },
    getReady({ moment, screen }: Pick<Instant, 'moment' | 'screen'>): 'preparing' | 'ready' {
      if (phase === 'notDrawn') {
        phase = 'drawing';
        show({ moment, delta: 0, screen });
        const finish = () => {
          phase = 'covered';
          firstDraw.resolve();
        };
        composition.waitUntilDrawn().then(finish, finish);
      }
      if (phase === 'drawing') return 'preparing';

      const isPictureEnough = moment < SAME_AS_PICTURE_UNTIL && !isNextSwapped;
      if (!isPictureEnough) phase = 'ready';
      if (phase === 'ready') return 'ready';

      const rehearsed = rehearsals.shift();
      if (rehearsed !== undefined) show({ moment: rehearsed, delta: 0, screen });
      return 'preparing';
    },
    draw(instant: Instant) {
      const delta = Math.min(instant.delta, LONGEST_STEP_SECONDS);
      sharpness.measure(delta, instant.moment);
      renderer.setPixelRatio(instant.screen.pixelRatio * sharpness.current());

      const isStandingStill = delta === 0;
      startedNearOpening ??= !isStandingStill && instant.moment < NEAR_OPENING_UNTIL;
      const flown = startedNearOpening && !isStandingStill ? shareTakenOver(time) : 1;
      const moment = instant.moment * flown;
      if (!isStandingStill) noticeMovement(moment);
      show({ ...instant, moment, delta });
    },
  };
}

export type Stage = ReturnType<typeof createStage>;

let lastCompile: { renderer?: WebGPURenderer; finished: Promise<unknown> } = {
  finished: Promise.resolve(),
};

function untilOthersCompiled(renderer: WebGPURenderer) {
  const { renderer: lastRenderer, finished } = lastCompile;
  const lastBackend = lastRenderer?.backend as { isWebGLBackend?: boolean } | undefined;
  // three.js never finishes compiling for a WebGL canvas that was removed.
  const mayNeverFinish = lastBackend?.isWebGLBackend && lastRenderer !== renderer;
  return mayNeverFinish ? Promise.resolve() : finished;
}

function compileInTurn(renderer: WebGPURenderer, compile: () => Promise<void>) {
  // three.js reports errors for the whole page, so an abandoned canvas has to finish failing first.
  const compiled = untilOthersCompiled(renderer).then(compile);
  lastCompile = { renderer, finished: compiled.catch(() => {}) };
  return compiled;
}

export async function loadStage({
  files,
  renderer,
  momentNow,
  signal,
  onFailure,
}: {
  files: Files;
  renderer: WebGPURenderer;
  momentNow: () => number;
  signal: AbortSignal;
  onFailure: (error: Error) => void;
}) {
  reportLostGraphics(renderer, onFailure);
  const assets = await loadAssets(files, renderer);
  signal.throwIfAborted();
  const stage = createStage(assets, renderer);

  const compiled = compileInTurn(renderer, () => {
    signal.throwIfAborted();
    reportLoggedErrors(onFailure);
    return stage.compile(momentNow(), signal);
  });
  await Promise.all([compiled, assets.fillPictures(signal)]);
  signal.throwIfAborted();
  return stage;
}
