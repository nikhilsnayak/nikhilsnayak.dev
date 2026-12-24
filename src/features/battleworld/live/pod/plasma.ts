import { clamp, exp, length, max, min, mix, pow, sqrt, uniform, vec2, vec3 } from 'three/tsl';

import type { Frame } from '../frame';
import { createMesh, RENDER_ORDER } from '../mesh';
import { createBoxGeometry } from '../shading/mist';
import { ramp, type Scalar, type Vec3 } from '../shading/nodes';
import type { Box } from '../shading/ray-march';
import type { Shading } from '../shading/shading';
import { createGasMaterial, streamingNoise } from './gas';

const BOX: Box = { low: [-6, -1.5, -1.5], high: [1.5, 1.5, 1.5] };

function fireColor(heat: Scalar) {
  const cool = mix(vec3(0.55, 0.035, 0.004), vec3(0.95, 0.12, 0.012), clamp(heat.div(0.1), 0, 1));
  const hottest = clamp(heat.sub(0.35).div(0.45), 0, 1);
  const hot = mix(vec3(1, 0.34, 0.07), vec3(1, 0.86, 0.66), hottest);
  return mix(cool, hot, clamp(heat.sub(0.1).div(0.25), 0, 1));
}

function behindNose(position: Vec3) {
  return max(position.x.negate().add(1.15), 0);
}

export function createPlasma(shading: Shading) {
  const heat = uniform(0);

  const glowAt = (position: Vec3) => {
    const behind = behindNose(position);
    const swayNoise = streamingNoise(shading, position, { stretch: [0.5, 1.4, 1.4], scale: 1.3 });
    const sway = swayNoise.sub(0.5).mul(behind).mul(0.34);
    const y = position.y.add(sway);
    const z = position.z.div(0.82).add(sway.mul(0.6)).sub(behind.mul(0.05));
    const fromMiddle = length(vec2(y, z));

    const skinRadius = sqrt(min(behind.add(0.1).div(0.75), 1)).mul(0.6);
    const fromSkin = fromMiddle.sub(skinRadius).div(behind.mul(0.085).add(0.08));
    const ripples = streamingNoise(shading, position, { stretch: [0.8, 3, 3], scale: 4.2 });
    const belowShare = ramp(z.negate(), -0.35, 0.45).add(0.35);
    const skin = exp(fromSkin.mul(fromSkin).negate())
      .mul(belowShare)
      .mul(exp(behind.mul(-1.35)))
      .mul(ripples.mul(1.1).add(0.35))
      .mul(ramp(position.x, 1.42, 1.18))
      .mul(0.75);

    const streaks = streamingNoise(shading, position, { stretch: [0.22, 3.2, 3.2], scale: 2.4 });
    const ribbons = pow(ramp(streaks, 0.42, 0.72), 1.5).add(0.12);
    const fromWake = fromMiddle.div(behind.mul(0.055).add(0.4));
    const wake = exp(fromWake.mul(fromWake).mul(-1.1))
      .mul(ribbons)
      .mul(exp(behind.mul(-0.72)))
      .mul(ramp(behind, 0.9, 2.3));

    return {
      color: fireColor(skin.mul(0.9).add(exp(behind.mul(-0.55)).mul(0.35))),
      power: skin.mul(0.8).add(wake.mul(1.1)).mul(heat.mul(4.6)),
    };
  };

  const material = createGasMaterial(shading, {
    box: BOX,
    steps: 44,
    opacity: 6,
    isEmptyAt: (position) => {
      const wakeRadius = behindNose(position).mul(0.24).add(0.95);
      return length(position.yz).greaterThan(wakeRadius);
    },
    glowAt,
  });

  const mesh = createMesh(createBoxGeometry(BOX), material, RENDER_ORDER.mist.plasma);
  return {
    mesh,
    update({ flightPoint, time }: Frame) {
      const flicker = 0.94 + 0.06 * Math.sin(time * 31);
      heat.value = flightPoint.heat * flicker;
      mesh.visible = flightPoint.heat > 0.01;
    },
  };
}
