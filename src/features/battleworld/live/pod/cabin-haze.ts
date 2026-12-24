import { dot, exp, float, Fn, length, uniform, vec3, vec4 } from 'three/tsl';

import { progress } from '../../timeline';
import type { Assets, Triple } from '../assets/load-assets';
import type { Frame } from '../frame';
import { createMesh, RENDER_ORDER } from '../mesh';
import { frameUniforms } from '../shading/frame-uniforms';
import { createBoxGeometry, createMistMaterial } from '../shading/mist';
import { ramp, type Vec3 } from '../shading/nodes';
import { type Box, lineOfSight, march, throughBox } from '../shading/ray-march';
import type { Shading } from '../shading/shading';

const BOX: Box = { low: [-0.24, -0.46, 0.18], high: [0.88, 0.46, 0.6] };
const RED = vec3(0.02, 0.0012, 0.0009);
const DIM = vec3(0.05, 0.022, 0.052);

function lampAt(position: Vec3, lamp: Triple) {
  const toLamp = position.sub(vec3(...lamp));
  return float(1).div(dot(toLamp, toLamp).add(0.012));
}

export function createCabinHaze({ world }: Assets, shading: Shading) {
  const [lampA, lampB] = world.meta.panelLamps;
  const thickness = uniform(0);

  const thicknessAt = (position: Vec3) => {
    const drift = vec3(
      frameUniforms.time.mul(0.035),
      frameUniforms.time.mul(-0.02),
      frameUniforms.time.mul(0.05),
    );
    const broad = shading.noise(position.mul(4.2).add(drift));
    const fine = shading.noise(position.mul(11).sub(drift));
    const wisps = ramp(broad.mul(0.7).add(fine.mul(0.3)), 0.4, 0.8);
    const fromMiddle = vec3(position.x.sub(0.3).div(0.56), position.y.div(0.46), 0);
    const insideShare = ramp(length(fromMiddle), 1.05, 0.7);
    return wisps.mul(insideShare).mul(thickness);
  };

  const material = createMistMaterial();
  material.colorNode = Fn(() => {
    const ray = lineOfSight();
    const span = throughBox(ray, BOX);
    const light = vec3(0).toVar();
    const visibility = float(1).toVar();
    march(ray, { span, steps: shading.raySteps(16) }, (position, stride) => {
      const kept = exp(thicknessAt(position).mul(stride).negate());
      const lamps = lampAt(position, lampA).add(lampAt(position, lampB)).mul(frameUniforms.alarm);
      const color = RED.mul(lamps).add(DIM);
      light.addAssign(color.mul(visibility).mul(kept.oneMinus()));
      visibility.mulAssign(kept);
    });
    return vec4(light, visibility.oneMinus());
  })();

  const mesh = createMesh(createBoxGeometry(BOX), material, RENDER_ORDER.mist.haze);
  return {
    mesh,
    update({ moment }: Frame) {
      const filled = progress(moment, 'hazeFillsCabin');
      const cleared = progress(moment, 'hazeClears');
      thickness.value = 5 * filled * (1 - cleared);
      mesh.visible = thickness.value > 0;
    },
  };
}
