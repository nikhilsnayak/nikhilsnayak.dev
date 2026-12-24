import {
  cameraPosition,
  dot,
  float,
  length,
  max,
  mix,
  normalize,
  positionWorld,
  texture3D,
  vec3,
} from 'three/tsl';

import type { Assets } from '../assets/load-assets';
import { DUSK, FIRE_COLOR } from './colors';
import { frameUniforms } from './frame-uniforms';
import { ramp, type Scalar, type Vec3 } from './nodes';

const RAY_STEPS_SHARE = { full: 1, half: 0.6 };

export function createShading({ textures, story, detail }: Assets) {
  const { site } = story.meta;
  const siteAxes = {
    up: vec3(...site.up),
    alongSlide: vec3(...site.along),
    acrossSlide: vec3(...site.across),
  };
  const toSun = vec3(...story.meta.toSun);

  const noise = (position: Vec3) => texture3D(textures.noise, position.mul(0.25)).r;

  const noise3 = (position: Vec3) =>
    vec3(noise(position), noise(position.add(5)), noise(position.add(9))).sub(0.5);

  const flattened = (position: Vec3) => {
    const facing = dot(normalize(position), siteAxes.up);
    const drop = max(facing.oneMinus().sub(0.02), 0).mul(0.94);
    const lift = drop.mul(ramp(facing, -0.6, 0.6)).mul(frameUniforms.groundFlatness);
    return position.add(siteAxes.up.mul(lift));
  };

  const eveningSky = (height: Scalar) => {
    const horizon = vec3(0.34, 0.135, 0.13);
    const aboveHorizon = vec3(0.085, 0.065, 0.15);
    const overhead = vec3(0.022, 0.026, 0.07);
    const low = mix(horizon, aboveHorizon, ramp(height, 0, 0.3));
    return mix(low, overhead, ramp(height, 0.18, 0.75));
  };

  const dimmed = (color: Vec3) => color.mul(mix(vec3(1), DUSK, frameUniforms.dusk));

  const hazed = (color: Vec3) => {
    const byDistance = ramp(length(cameraPosition.sub(positionWorld)), 0.3, 1.6).mul(0.85);
    const facing = dot(normalize(positionWorld), siteAxes.up);
    const aroundTheBend = ramp(facing, 0.95, 0.8).mul(0.84);
    const haze = max(byDistance, aroundTheBend).mul(frameUniforms.cameraLanding);
    return mix(color, eveningSky(float(0.02)).mul(0.7), haze);
  };

  const firelight = (positionInWorld: Vec3, normal: Vec3) => {
    const toFire = frameUniforms.firePosition.sub(positionInWorld);
    const distance = max(length(toFire), 0.004);
    const facing = max(dot(toFire.div(distance), normal), 0);
    const sphereArea = distance.mul(distance).mul(4 * Math.PI);
    const received = frameUniforms.firePower.mul(facing).div(sphereArea);
    return vec3(...FIRE_COLOR)
      .mul(received)
      .div(Math.PI);
  };

  const rockColor = (seed: Scalar, position: Vec3) => {
    const dark = vec3(0.075, 0.058, 0.046);
    const pale = vec3(0.2, 0.135, 0.09);
    const grain = noise(position.mul(7).add(seed.mul(30)));
    return mix(dark, pale, seed).mul(grain.mul(1.3).add(0.35));
  };

  return {
    siteAxes,
    toSun,
    noise,
    noise3,
    flattened,
    eveningSky,
    dimmed,
    hazed,
    firelight,
    rockColor,
    raySteps: (count: number) => Math.round(count * RAY_STEPS_SHARE[detail]),
  };
}

export type Shading = ReturnType<typeof createShading>;
