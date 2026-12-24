import { Break, exp, Fn, If, vec3, vec4 } from 'three/tsl';

import { frameUniforms } from '../shading/frame-uniforms';
import { isInHull } from '../shading/hull-shape';
import { createMistMaterial, isUnderground } from '../shading/mist';
import type { Condition, Scalar, Vec3 } from '../shading/nodes';
import { type Box, lineOfSight, march, throughBox } from '../shading/ray-march';
import type { Shading } from '../shading/shading';

type Gas = {
  box: Box;
  steps: number;
  opacity: number;
  isEmptyAt: (position: Vec3) => Condition;
  glowAt: (position: Vec3) => { color: Vec3; power: Scalar };
};

export function createGasMaterial(
  shading: Shading,
  { box, steps, opacity, isEmptyAt, glowAt }: Gas,
) {
  const material = createMistMaterial();
  material.colorNode = Fn(() => {
    const ray = lineOfSight();
    const span = throughBox(ray, box);
    const light = vec3(0).toVar();
    march(ray, { span, steps: shading.raySteps(steps) }, (position, stride) => {
      If(isInHull(position).or(isUnderground(position)), () => {
        Break();
      });
      If(isEmptyAt(position).not(), () => {
        const { color, power } = glowAt(position);
        light.addAssign(color.mul(power.mul(stride)));
      });
    });
    return vec4(light, exp(light.r.mul(-opacity)).oneMinus());
  })();
  return material;
}

export function streamingNoise(
  { noise }: Shading,
  position: Vec3,
  { stretch, scale }: { stretch: [number, number, number]; scale: number },
) {
  const streamed = position.mul(vec3(...stretch)).add(vec3(frameUniforms.airflow, 0, 0));
  return noise(streamed.mul(scale));
}
