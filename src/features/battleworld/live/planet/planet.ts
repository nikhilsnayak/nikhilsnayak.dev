import { type DirectionalLight, Group } from 'three/webgpu';

import type { Assets } from '../assets/load-assets';
import type { Frame, ScenePart } from '../frame';
import type { Shading } from '../shading/shading';
import { createBolts } from './bolts';
import { createGround } from './ground';
import { createMantle } from './mantle';
import { createPlaces } from './places';
import { createSky } from './sky';
import { createStones } from './stones';
import { createVeils } from './veils';

export function createPlanet(assets: Assets, shading: Shading, sun: DirectionalLight) {
  const ground = createGround(assets, shading, sun);
  const mantle = createMantle(assets, shading);
  const veils = createVeils(assets, shading);
  const bolts = createBolts(assets, shading);
  const stones = createStones(assets, shading);
  const places = createPlaces(assets, shading);
  const sky = createSky(shading);

  const object = new Group();
  object.add(
    ground.mesh,
    mantle.mesh,
    sky.mesh,
    ...veils.meshes,
    bolts.mesh,
    ...stones.meshes,
    ...places.meshes,
  );
  const parts: ScenePart[] = [ground, places, sky];

  return {
    object,
    update(frame: Frame) {
      object.visible = frame.phase !== 'cabin';
      for (const part of parts) part.update(frame);
    },
  };
}
