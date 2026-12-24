import { abs, clamp, exp, length, mix, vec2, vec3 } from 'three/tsl';

import type { Frame } from '../frame';
import { createMesh, RENDER_ORDER } from '../mesh';
import { frameUniforms } from '../shading/frame-uniforms';
import { createBoxGeometry } from '../shading/mist';
import { ramp, type Vec3 } from '../shading/nodes';
import type { Box } from '../shading/ray-march';
import type { Shading } from '../shading/shading';
import { createGasMaterial, streamingNoise } from './gas';

const BOX: Box = { low: [-3, -0.6, -0.6], high: [-1.12, 0.6, 0.6] };
const NOZZLES_AT = -1.12;
const NOZZLES_FROM_MIDDLE = [-0.27, 0, 0.27];

export function createJet(shading: Shading) {
  const glowAt = (position: Vec3) => {
    const behind = position.x.negate().add(NOZZLES_AT);
    const width = behind.mul(0.05).add(0.062);
    const beams = NOZZLES_FROM_MIDDLE.map((nozzle) => {
      const fromBeam = length(vec2(position.y.sub(nozzle), position.z)).div(width);
      return exp(fromBeam.mul(fromBeam).negate());
    });
    const flutter = streamingNoise(shading, position, { stretch: [0.7, 4, 4], scale: 3 });
    const power = beams[0]
      .add(beams[1])
      .add(beams[2])
      .mul(exp(behind.mul(-2.4)))
      .mul(ramp(behind, 0, 0.03))
      .mul(flutter.mul(1.3).add(0.2));
    const color = mix(vec3(0.1, 0.24, 1), vec3(0.62, 0.8, 1), clamp(power.div(0.6), 0, 1));
    return { color, power: power.mul(frameUniforms.thrust.mul(5)) };
  };

  const material = createGasMaterial(shading, {
    box: BOX,
    steps: 28,
    opacity: 0,
    isEmptyAt: (position) => abs(position.z).greaterThan(0.42),
    glowAt,
  });
  material.depthTest = true;

  const mesh = createMesh(createBoxGeometry(BOX), material, RENDER_ORDER.world.inFront);
  return {
    mesh,
    update({ flightPoint }: Frame) {
      mesh.visible = flightPoint.thrust > 0.01;
    },
  };
}
