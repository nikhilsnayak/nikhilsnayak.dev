import { uniform } from 'three/tsl';
import { Matrix4, Vector3 } from 'three/webgpu';

import { progress } from '../../timeline';
import type { Frame } from '../frame';

export const frameUniforms = {
  time: uniform(0),
  groundFlatness: uniform(0),
  cameraLanding: uniform(0),
  dusk: uniform(0),
  hullCrush: uniform(0),
  glassBreak: uniform(0),
  firePosition: uniform(new Vector3()),
  firePower: uniform(0),
  alarm: uniform(0),
  thrust: uniform(0),
  airflow: uniform(0),
  worldToPod: uniform(new Matrix4()),
};

export function updateFrameUniforms(frame: Frame) {
  const { moment, time, flightPoint, fireLight } = frame;
  const thrustFlicker = 0.9 + 0.1 * Math.sin(time * 47);

  frameUniforms.time.value = time;
  frameUniforms.groundFlatness.value = flightPoint.groundFlatness;
  frameUniforms.cameraLanding.value = progress(moment, 'cameraLands');
  frameUniforms.dusk.value = progress(moment, 'duskFalls');
  frameUniforms.hullCrush.value = frame.hullCrush;
  frameUniforms.glassBreak.value = progress(moment, 'glassBreaks');
  frameUniforms.firePosition.value.copy(fireLight.position);
  frameUniforms.firePower.value = fireLight.power;
  frameUniforms.alarm.value = frame.alarm;
  frameUniforms.thrust.value = flightPoint.thrust * thrustFlicker;
  frameUniforms.airflow.value = moment * 40 + time * 5;
  frameUniforms.worldToPod.value.copy(frame.podToWorld).invert();
}
