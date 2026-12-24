import { clamp, Fn, mix, uniform, vec3, vec4 } from 'three/tsl';
import { DoubleSide, type PerspectiveCamera, PlaneGeometry } from 'three/webgpu';

import type { Assets } from '../assets/load-assets';
import type { Frame } from '../frame';
import { createMesh, RENDER_ORDER } from '../mesh';
import { frameUniforms } from '../shading/frame-uniforms';
import { createGlowMaterial } from '../shading/glow-material';
import type { Scalar } from '../shading/nodes';
import { lineOfSight, march, throughBall } from '../shading/ray-march';
import type { Shading } from '../shading/shading';
import { PUFF_RADIUS, puffDensity } from './cloud';

function flameColor(density: Scalar) {
  const red = vec3(0.9, 0.09, 0.008);
  const orange = vec3(1, 0.27, 0.035);
  const yellow = vec3(1, 0.7, 0.32);
  const outside = mix(red, orange, clamp(density.div(0.4), 0, 1));
  return mix(outside, yellow, clamp(density.sub(0.4).div(0.55), 0, 1));
}

export function createFlame({ story }: Assets, shading: Shading, camera: PerspectiveCamera) {
  const { wreckSize, tearAt } = story.meta;
  const brightness = uniform(0);

  const material = createGlowMaterial('add');
  material.side = DoubleSide;
  material.colorNode = Fn(() => {
    const ray = lineOfSight();
    const span = throughBall(ray, PUFF_RADIUS);
    const light = vec3(0).toVar();
    march(ray, { span, steps: shading.raySteps(20) }, (position, stride) => {
      const density = puffDensity(shading, position, frameUniforms.time.mul(1.4)).toVar();
      light.addAssign(flameColor(density).mul(density.mul(stride)));
    });
    return vec4(light.mul(brightness), 1);
  })();

  const facingCamera = new PlaneGeometry(3, 3);
  const mesh = createMesh(facingCamera, material, RENDER_ORDER.world.inFront);
  mesh.scale.setScalar(0.46 * wreckSize);

  return {
    mesh,
    update({ fire, fireFlicker, isWreckFireVisible, podToWorld }: Frame) {
      brightness.value = 1.4 * fire * fireFlicker;
      mesh.visible = isWreckFireVisible;
      mesh.position.set(tearAt + 0.04, 0, 0.12).applyMatrix4(podToWorld);
      mesh.quaternion.copy(camera.quaternion);
    },
  };
}
