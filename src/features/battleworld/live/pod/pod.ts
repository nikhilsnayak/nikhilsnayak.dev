import { Group, type WebGPURenderer } from 'three/webgpu';

import type { Assets } from '../assets/load-assets';
import type { Frame, ScenePart } from '../frame';
import type { Shading } from '../shading/shading';
import { createAlarmLamp } from './alarm-lamp';
import { createCabinHaze } from './cabin-haze';
import { createCabinPicture } from './cabin-picture';
import { createGlass } from './glass';
import { createHull } from './hull';
import { createJet } from './jet';
import { createPilot } from './pilot';
import { createPlasma } from './plasma';

export function createPod(assets: Assets, shading: Shading, renderer: WebGPURenderer) {
  const picture = createCabinPicture(assets);
  const hull = createHull(assets, shading, picture, renderer);
  const pilot = createPilot(assets, picture);
  const jet = createJet(shading);
  const glass = createGlass(assets, shading);
  const alarmLamp = createAlarmLamp(assets);
  const plasma = createPlasma(shading);
  const haze = createCabinHaze(assets, shading);

  hull.front.add(...pilot.meshes, jet.mesh, glass.mesh, alarmLamp.light);
  const object = new Group();
  object.add(hull.front, hull.tail, hull.fin);

  const mist = new Group();
  mist.matrixAutoUpdate = false;
  mist.add(plasma.mesh, haze.mesh);

  const parts: ScenePart[] = [picture, hull, pilot, jet, glass, alarmLamp, plasma, haze];

  return {
    object,
    mist,
    update(frame: Frame) {
      mist.matrix.copy(frame.podToWorld);
      for (const part of parts) part.update(frame);
    },
  };
}
