import { MathUtils, Matrix4, Vector3 } from 'three/webgpu';

import { FIRST_HIT, progress, SECOND_HIT } from '../timeline';
import type { Assets } from './assets/load-assets';
import { createFlightPath, type FlightPoint } from './flight-path';
import { PLANET_RADIUS } from './planet/radius';

type Phase = 'falling' | 'wreck' | 'cabin';

type Screen = {
  width: number;
  height: number;
  pixelRatio: number;
  areWordsBeside: boolean;
  theme: 'light' | 'dark';
  pointer: { x: number; y: number };
};

export type Instant = { moment: number; delta: number; screen: Screen };

export type Frame = Instant & {
  time: number;
  phase: Phase;
  flightPoint: FlightPoint;
  podToWorld: Matrix4;
  hullCrush: number;
  sunOnPod: number;
  fire: number;
  fireFlicker: number;
  fireLight: { position: Vector3; power: number };
  isWreckFireVisible: boolean;
  alarm: number;
};

export type ScenePart = { update(frame: Frame): void };

function phaseAt(moment: number): Phase {
  if (moment < FIRST_HIT) return 'falling';
  if (progress(moment, 'cameraEntersCabin') < 1) return 'wreck';
  return 'cabin';
}

function crushAt(moment: number) {
  return 0.75 * progress(moment, 'glassBreaks') + 0.25 * progress(moment, 'hullTears');
}

function fireAt(moment: number) {
  if (moment < SECOND_HIT) return 0;
  return 1 - 0.62 * progress(moment, 'fireDiesDown');
}

function alarmAt(moment: number, time: number) {
  const pulse = (0.5 + 0.5 * Math.sin(time * 3.4)) ** 2;
  return progress(moment, 'alarmStarts') * (0.3 + 0.7 * pulse);
}

function sunOn(position: Vector3, toSun: Vector3) {
  const towardsSun = position.dot(toSun);
  const isOnDaySide = towardsSun > 0;
  if (isOnDaySide) return 1;

  const shadowAxis = toSun.clone().multiplyScalar(towardsSun);
  const fromShadowAxis = position.distanceTo(shadowAxis);
  return MathUtils.smoothstep(fromShadowAxis, PLANET_RADIUS - 0.02, PLANET_RADIUS + 0.18);
}

function plasmaLight({ heat, podSize }: FlightPoint, podToWorld: Matrix4) {
  return {
    position: new Vector3(1.35, 0, -0.5).applyMatrix4(podToWorld),
    power: 6 * heat * podSize ** 2,
  };
}

function wreckFireLight(
  { podSize }: FlightPoint,
  podToWorld: Matrix4,
  { tearAt, strength }: { tearAt: number; strength: number },
) {
  const inTear = new Vector3(tearAt - 0.02, 0, 0.1).applyMatrix4(podToWorld);
  const outward = inTear.clone().normalize();
  return {
    position: inTear.addScaledVector(outward, 0.012),
    power: 6.25 * strength * podSize ** 2,
  };
}

export function createFrames(assets: Assets) {
  const { toSun, tearAt } = assets.story.meta;
  const path = createFlightPath(assets);
  const sunDirection = new Vector3(...toSun);

  return {
    at(instant: Instant, time: number): Frame {
      const { moment } = instant;
      const phase = phaseAt(moment);
      const flightPoint = path.at(moment);
      const { position, rotation } = flightPoint.front;
      const scale = new Vector3().setScalar(flightPoint.podSize);
      const podToWorld = new Matrix4().compose(position, rotation, scale);
      const fire = fireAt(moment);
      const fireFlicker = 0.85 + 0.1 * Math.sin(time * 17) + 0.05 * Math.sin(time * 41);

      return {
        ...instant,
        time,
        phase,
        flightPoint,
        podToWorld,
        hullCrush: crushAt(moment),
        sunOnPod: sunOn(position, sunDirection),
        fire,
        fireFlicker,
        fireLight:
          phase === 'falling'
            ? plasmaLight(flightPoint, podToWorld)
            : wreckFireLight(flightPoint, podToWorld, { tearAt, strength: fire * fireFlicker }),
        isWreckFireVisible: fire > 0 && progress(moment, 'smokeClears') < 1,
        alarm: alarmAt(moment, time),
      };
    },
  };
}
