import { Group, type PerspectiveCamera } from 'three/webgpu';

import type { Assets } from '../assets/load-assets';
import type { Frame, ScenePart } from '../frame';
import type { Shading } from '../shading/shading';
import { createDebris } from './debris';
import { createDust } from './dust';
import { createFlame } from './flame';
import { createSmoke } from './smoke';

export function createCrash(assets: Assets, shading: Shading, camera: PerspectiveCamera) {
  const debris = createDebris(assets, shading);
  const flame = createFlame(assets, shading, camera);
  const dust = createDust(assets, shading);
  const smoke = createSmoke(assets, shading);

  const object = new Group();
  object.add(...debris.meshes, flame.mesh);
  const mist = new Group();
  mist.add(...dust.meshes, smoke.mesh);

  const parts: ScenePart[] = [debris, flame, dust, smoke];

  return {
    object,
    mist,
    update(frame: Frame) {
      object.visible = frame.phase !== 'cabin';
      mist.visible = frame.phase !== 'cabin';
      for (const part of parts) part.update(frame);
    },
  };
}
