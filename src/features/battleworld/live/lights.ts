import { DirectionalLight, Group, MathUtils, PointLight } from 'three/webgpu';

import { progress, SHADOW_CASTERS_SETTLE, SHADOW_CASTERS_START_MOVING } from '../timeline';
import type { Assets } from './assets/load-assets';
import type { Frame, ScenePart } from './frame';
import { FIRE_COLOR, SUN_COLOR, SUN_POWER } from './shading/colors';

function createSun({ story, detail }: Assets) {
  const { site, toSun } = story.meta;
  const light = new DirectionalLight();
  light.target.position.set(...site.centre);
  light.position.set(...toSun).add(light.target.position);

  const { shadow } = light;
  light.castShadow = true;
  shadow.autoUpdate = false;
  shadow.bias = -0.0006;
  shadow.mapSize.setScalar(detail === 'full' ? 2048 : 1024);
  shadow.camera.left = -0.4;
  shadow.camera.right = 0.4;
  shadow.camera.top = 0.4;
  shadow.camera.bottom = -0.4;
  shadow.camera.near = 0.1;
  shadow.camera.far = 2;

  let shadowsDrawnAt: number | undefined;

  return {
    light,
    update({ moment, sunOnPod }: Frame) {
      const dusk = progress(moment, 'duskFalls');
      const [red, green, blue] = SUN_COLOR;
      light.intensity = SUN_POWER * sunOnPod * (1 - 0.86 * dusk);
      light.color.setRGB(
        red,
        green * (0.45 + 0.55 * sunOnPod) * (1 - 0.25 * dusk),
        blue * (0.2 + 0.8 * sunOnPod),
      );

      const castersAt = MathUtils.clamp(moment, SHADOW_CASTERS_START_MOVING, SHADOW_CASTERS_SETTLE);
      if (castersAt !== shadowsDrawnAt) {
        shadow.needsUpdate = true;
        shadowsDrawnAt = castersAt;
      }
    },
  };
}

function createPodLight() {
  const light = new DirectionalLight();
  return {
    light,
    update({ moment, flightPoint }: Frame) {
      const dusk = progress(moment, 'duskFalls');
      const extraAtStart = 0.5 * (1 - progress(moment, 'podLightSoftens'));
      const extraOnWreck = 1.4 * progress(moment, 'wreckIsLit');
      const dimmed = 0.68 * progress(moment, 'podLightDims');
      const returned = 0.75 * progress(moment, 'podLightReturns');
      const brightness = (1 + extraAtStart + extraOnWreck) * (1 - dimmed + returned);

      light.position.copy(flightPoint.podLight.position);
      light.intensity = flightPoint.podLight.power * brightness;
      light.color.setRGB(1 - 0.2 * dusk, 0.95 - 0.3 * dusk, 0.88 + 0.12 * dusk);
    },
  };
}

function createSkyLight() {
  const light = new DirectionalLight();
  light.color.setRGB(0.52, 0.66, 0.9);
  light.intensity = 0.75;
  return {
    light,
    update({ flightPoint }: Frame) {
      light.position.copy(flightPoint.skyLight.position);
    },
  };
}

function createFireLight() {
  const light = new PointLight();
  light.color.setRGB(...FIRE_COLOR);
  return {
    light,
    update({ fireLight }: Frame) {
      light.position.copy(fireLight.position);
      light.power = fireLight.power;
    },
  };
}

export function createLights(assets: Assets) {
  const sun = createSun(assets);
  const podLight = createPodLight();
  const skyLight = createSkyLight();
  const fireLight = createFireLight();

  const object = new Group();
  for (const { light } of [sun, podLight, skyLight]) object.add(light, light.target);
  object.add(fireLight.light);
  const parts: ScenePart[] = [sun, podLight, skyLight, fireLight];

  return {
    object,
    sun: sun.light,
    update(frame: Frame) {
      for (const part of parts) part.update(frame);
    },
  };
}
