import { attribute, Fn, mix, positionGeometry, uniform } from 'three/tsl';
import {
  DoubleSide,
  MathUtils,
  MeshBasicNodeMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
} from 'three/webgpu';

import { progress, steadyProgress } from '../../timeline';
import type { Assets } from '../assets/load-assets';
import type { Frame } from '../frame';
import { createMesh } from '../mesh';
import { bakedLight, decodeLight } from '../shading/nodes';
import { createProjection } from '../shading/projection';

const LOOKS_AT = new Vector3(0, 0, -0.34);
const STARTS_BESIDE_PICTURE_BY = new Vector3(0.03, -0.06, -0.01);

const FRAMING = {
  wide: { size: 1.52, perHeight: 1, perWidth: 0.57, cutOffTop: 0.12, middleFromLeft: 0.21 },
  tall: { size: 1.035, perHeight: 0.5625, perWidth: 0.75, cutOffTop: 0.034, middleFromLeft: 0.5 },
};

export function createThroneRoom({ throneModel, textures, shape }: Assets) {
  const view = throneModel.meta;
  const project = createProjection(view, textures.throneDepth, 0.034);
  const closeness = uniform(0);

  const material = new MeshBasicNodeMaterial({ side: DoubleSide });
  material.colorNode = Fn(() => {
    const ownColor = decodeLight(attribute<'vec3'>('tint', 'vec3'));
    const { spot, pictureShare, backgroundShare } = project({
      position: positionGeometry,
      trust: closeness,
    });
    const behind = mix(ownColor, bakedLight(textures.throneBackground, spot), backgroundShare);
    return mix(behind, bakedLight(textures.throne, spot), pictureShare);
  })();

  const scene = new Scene();
  scene.add(createMesh(throneModel.geometry('hall', ['tint']), material));

  const pictureTakenFrom = new Vector3(...view.eye);
  const fieldOfView = 2 * MathUtils.radToDeg(Math.atan(view.sides.top));
  const camera = new PerspectiveCamera(fieldOfView, 1, 0.1, 20);
  camera.up.set(0, 0, 1);

  const coverScreen = ({ width, height }: Frame['screen']) => {
    const { size, perHeight, perWidth, cutOffTop, middleFromLeft } = FRAMING[shape];
    const { right, top } = view.sides;
    const fullHeight = Math.max(height * perHeight, width * perWidth) * size;
    const fullWidth = (fullHeight * right) / top;
    const x = fullWidth / 2 - width * middleFromLeft;
    const y = fullHeight * cutOffTop;
    camera.setViewOffset(fullWidth, fullHeight, x, y, width, height);
  };

  return {
    scene,
    camera,
    update({ moment, time, screen }: Frame) {
      scene.visible = steadyProgress(moment, 'bladeCrosses') > 0;
      if (!scene.visible) return;

      coverScreen(screen);

      const distanceLeft = 1 - progress(moment, 'throneCameraArrives');
      camera.position
        .copy(pictureTakenFrom)
        .addScaledVector(STARTS_BESIDE_PICTURE_BY, distanceLeft);
      camera.position.x += 0.004 * Math.sin(time * 0.31);
      camera.position.z += 0.003 * Math.sin(time * 0.23);
      camera.lookAt(LOOKS_AT);

      const distance = camera.position.distanceTo(pictureTakenFrom);
      closeness.value = 1 - MathUtils.smoothstep(distance, 0.13, 0.22);
    },
  };
}

export type ThroneRoom = ReturnType<typeof createThroneRoom>;
