import { clamp, hash, log2, max, min, screenCoordinate, sign, texture3D, vec4 } from 'three/tsl';
import type { Data3DTexture } from 'three/webgpu';

import { COLOR_STEPS } from '../assets/load-textures';
import { frameUniforms } from './frame-uniforms';
import type { Vec3, Vec4 } from './nodes';

function brightest(color: Vec3) {
  return max(color.r, color.g, color.b);
}

function lookUp(colors: Data3DTexture, light: Vec3) {
  const stops = log2(max(light, 1e-6));
  const share = clamp(stops.add(11).div(15), 0, 1);
  const middleOfStep = share
    .mul(COLOR_STEPS - 1)
    .add(0.5)
    .div(COLOR_STEPS);
  return texture3D(colors, middleOfStep).rgb;
}

function filmGrain(color: Vec3) {
  const pixel = screenCoordinate.x.floor().add(screenCoordinate.y.floor().mul(4096));
  const picture = frameUniforms.time.mul(24).floor().mod(64).mul(7919);
  const bright = brightest(color);
  const strength = bright.mul(0.022).add(0.007);
  return hash(pixel.add(picture)).sub(0.5).mul(strength).mul(sign(bright));
}

export function graded(light: Vec4, colors: Data3DTexture) {
  const color = lookUp(colors, light.rgb);
  const alpha = max(light.a, min(brightest(color).mul(1.6), 1));
  return vec4(color.add(filmGrain(color)), alpha);
}
