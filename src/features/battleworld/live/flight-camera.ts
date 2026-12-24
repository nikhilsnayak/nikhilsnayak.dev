import { MathUtils, PerspectiveCamera, Quaternion, Vector2, Vector3 } from 'three/webgpu';

import { FIRST_HIT, progress, SECOND_HIT, shareTakenOver } from '../timeline';
import type { Assets } from './assets/load-assets';
import type { Frame } from './frame';
import { PLANET_RADIUS } from './planet/radius';

const PICTURE_SHAPE = {
  wide: { width: 16, height: 9 },
  tall: { width: 9, height: 16 },
};
const LONGER_SIDE_DEGREES = 40;

const FOCUS_FROM_LEFT = { wide: 0.66, tall: 0.5 };
const WIDTH_SHARE_FOR_WORDS = 0.1;

const LEAN_STRENGTH = 0.045;

function fieldOfView({ width, height }: { width: number; height: number }) {
  const halfLongerSide = Math.tan(MathUtils.degToRad(LONGER_SIDE_DEGREES / 2));
  const halfHeight = (halfLongerSide * height) / Math.max(width, height);
  return 2 * MathUtils.radToDeg(Math.atan(halfHeight));
}

export function createFlightCamera({ shape }: Assets) {
  const picture = PICTURE_SHAPE[shape];
  const camera = new PerspectiveCamera(fieldOfView(picture), 1, 0.006, 40);
  const lean = new Vector2();
  const pod = new Vector3();
  const turn = new Quaternion();

  const turnBy = (upwards: number, sideways: number) => {
    turn.set(upwards / 2, sideways / 2, 0, 1).normalize();
    camera.quaternion.multiply(turn);
  };

  const followPath = ({ flightPoint }: Frame) => {
    camera.position.copy(flightPoint.camera.position);
    camera.quaternion.copy(flightPoint.camera.rotation);
    camera.zoom = flightPoint.camera.zoom;
  };

  const coverScreen = ({ screen }: Frame) => {
    const { width, height, areWordsBeside } = screen;
    const scale = Math.max(width / picture.width, height / picture.height);
    const fullWidth = picture.width * scale;
    const fullHeight = picture.height * scale;
    const aside = areWordsBeside ? width * WIDTH_SHARE_FOR_WORDS : 0;
    const left = (width - fullWidth) * FOCUS_FROM_LEFT[shape] + aside;
    const top = (height - fullHeight) / 2;
    camera.setViewOffset(fullWidth, fullHeight, -left, -top, width, height);
  };

  const leanWithPointer = ({ moment, delta, time, phase, podToWorld, screen }: Frame) => {
    lean.x = MathUtils.damp(lean.x, screen.pointer.x, 3, delta);
    lean.y = MathUtils.damp(lean.y, screen.pointer.y, 3, delta);
    const strength = LEAN_STRENGTH * shareTakenOver(time) * (1 - progress(moment, 'cameraSettles'));

    const toGround = camera.position.length() - PLANET_RADIUS;
    let toFocus = Math.max(0.3, toGround);
    if (phase !== 'falling') {
      pod.setFromMatrixPosition(podToWorld);
      toFocus = Math.min(toFocus, camera.position.distanceTo(pod));
    }

    camera.translateX(lean.x * strength * toFocus);
    camera.translateY(lean.y * strength * toFocus);
    turnBy(-lean.y * strength, lean.x * strength);
  };

  const shakeFromHits = ({ moment }: Frame) => {
    const strengthOf = (hit: number) => {
      if (moment < hit) return 0;
      return 0.011 * Math.exp((hit - moment) / 0.022);
    };
    const strength = Math.max(strengthOf(FIRST_HIT), strengthOf(SECOND_HIT));
    turnBy(strength * Math.sin(moment * 700), strength * Math.sin(moment * 910 + 1));
  };

  return {
    camera,
    update(frame: Frame) {
      followPath(frame);
      coverScreen(frame);
      leanWithPointer(frame);
      shakeFromHits(frame);
    },
  };
}
