import {
  cameraPosition,
  dot,
  Fn,
  max,
  mix,
  normalize,
  positionWorld,
  pow,
  vec3,
  vec4,
} from 'three/tsl';
import { BackSide, IcosahedronGeometry } from 'three/webgpu';

import { progress } from '../../timeline';
import type { Frame } from '../frame';
import { createMesh } from '../mesh';
import { frameUniforms } from '../shading/frame-uniforms';
import { createGlowMaterial } from '../shading/glow-material';
import { ramp } from '../shading/nodes';
import type { Shading } from '../shading/shading';

export function createSky({ siteAxes, toSun, noise, eveningSky }: Shading) {
  const material = createGlowMaterial('cover');
  material.side = BackSide;
  material.colorNode = Fn(() => {
    const direction = normalize(positionWorld.sub(cameraPosition));
    const height = dot(direction, siteAxes.up);
    const alongSlide = dot(direction, siteAxes.alongSlide);
    const acrossSlide = dot(direction, siteAxes.acrossSlide);

    const lookingUp = max(height, 0).add(0.14);
    const x = alongSlide.div(lookingUp);
    const y = acrossSlide.div(lookingUp);
    const streaks = noise(vec3(x.mul(0.7), y.mul(2.6), 4));
    const wisps = noise(vec3(x.mul(2.4), y.mul(8), 9));
    const aboveHorizonShare = ramp(height, 0.03, 0.2);
    const cloud = ramp(streaks.mul(0.7).add(wisps.mul(0.3)), 0.44, 0.66).mul(aboveHorizonShare);
    const cloudColor = mix(vec3(0.62, 0.24, 0.24), vec3(0.1, 0.07, 0.17), ramp(height, 0.1, 0.6));

    const mist = noise(vec3(alongSlide.mul(3), acrossSlide.mul(3), height.mul(16)));
    const belowHorizon = ramp(height, -0.55, 0.04).mul(0.8).add(0.2);
    const aroundSun = pow(max(dot(direction, toSun), 0), 5).mul(ramp(height, 0.7, 0));
    const sunset = vec3(1, 0.4, 0.15).mul(aroundSun.mul(0.55));

    const color = mix(eveningSky(max(height, 0)), cloudColor, cloud.mul(0.6))
      .mul(mist.mul(0.9).add(0.55))
      .mul(belowHorizon)
      .add(sunset)
      .mul(frameUniforms.dusk.mul(-0.35).add(1));
    return vec4(color.mul(frameUniforms.cameraLanding), frameUniforms.cameraLanding);
  })();

  const mesh = createMesh(new IcosahedronGeometry(12, 4), material);
  return {
    mesh,
    update({ moment }: Frame) {
      mesh.visible = progress(moment, 'cameraLands') > 0;
    },
  };
}
