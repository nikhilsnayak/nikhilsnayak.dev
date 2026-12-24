import { PointLight, Vector3 } from 'three/webgpu';

import type { Assets } from '../assets/load-assets';
import type { Frame } from '../frame';

export function createAlarmLamp({ world }: Assets) {
  const light = new PointLight();
  light.color.setRGB(1, 0.05, 0.03);
  const [, panel] = world.meta.panelLamps;
  const inFrontOfPanel = new Vector3(0.06, -0.03, 0.05);
  light.position.set(...panel).add(inFrontOfPanel);

  return {
    light,
    update({ alarm, flightPoint }: Frame) {
      light.intensity = 0.42 * alarm * flightPoint.podSize ** 2;
    },
  };
}
