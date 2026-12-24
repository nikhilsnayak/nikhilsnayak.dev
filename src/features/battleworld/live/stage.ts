import { Scene, type WebGPURenderer } from 'three/webgpu';

import { LAST_MOMENT, shareTakenOver } from '../timeline';
import type { Detail, Shape } from '../use-screen';
import { createAdaptiveSharpness } from './adaptive-sharpness';
import { type Assets, loadAssets } from './assets/load-assets';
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
const LONGEST_STEP_SECONDS = 0.1;
const NEAR_OPENING_UNTIL = 0.5;

function createStage(assets: Assets, renderer: WebGPURenderer) {
  const frames = createFrames(assets);
  const shading = createShading(assets);

  const flightCamera = createFlightCamera(assets);
  const lights = createLights(assets);
  const planet = createPlanet(assets, shading, lights.sun);
  const pod = createPod(assets, shading, renderer);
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
  const rehearsalsLeft = Object.values(REHEARSED_MOMENTS);
  let time = 0;
  let startedNearOpening: boolean | undefined;
  let isRehearsed = false;

  const show = (instant: Instant) => {
    time += instant.delta;
    const frame = frames.at(instant, time);
    updateFrameUniforms(frame);
    flightCamera.update(frame);
    for (const part of parts) part.update(frame);
    composition.render();
  };

  return {
    compile: (signal: AbortSignal) => composition.compile(signal),
    rehearse(screen: Instant['screen']): 'rehearsing' | 'ready' {
      if (isRehearsed) return 'ready';

      const moment = rehearsalsLeft.shift();
      if (moment === undefined) return 'rehearsing';

      show({ moment, delta: 0, screen });
      if (rehearsalsLeft.length === 0) {
        const finish = () => {
          isRehearsed = true;
        };
        composition.waitUntilDrawn().then(finish, finish);
      }
      return 'rehearsing';
    },
    draw(instant: Instant) {
      const delta = Math.min(instant.delta, LONGEST_STEP_SECONDS);
      sharpness.measure(delta, instant.moment);
      renderer.setPixelRatio(instant.screen.pixelRatio * sharpness.current());

      const isStandingStill = delta === 0;
      startedNearOpening ??= !isStandingStill && instant.moment < NEAR_OPENING_UNTIL;
      const flown = startedNearOpening && !isStandingStill ? shareTakenOver(time) : 1;
      show({ ...instant, moment: instant.moment * flown, delta });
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

export async function loadStage({
  shape,
  detail,
  renderer,
  signal,
  onFailure,
}: {
  shape: Shape;
  detail: Detail;
  renderer: WebGPURenderer;
  signal: AbortSignal;
  onFailure: (error: Error) => void;
}) {
  reportLostGraphics(renderer, onFailure);
  const assets = await loadAssets(shape, detail, renderer, signal);
  const stage = createStage(assets, renderer);

  // three.js reports errors for the whole page, so an abandoned canvas has to finish failing first.
  const compiled = untilOthersCompiled(renderer).then(() => {
    signal.throwIfAborted();
    reportLoggedErrors(onFailure);
    return stage.compile(signal);
  });
  lastCompile = { renderer, finished: compiled.catch(() => {}) };

  await compiled;
  signal.throwIfAborted();
  return stage;
}
