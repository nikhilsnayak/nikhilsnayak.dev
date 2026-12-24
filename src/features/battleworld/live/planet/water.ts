import { dot, float, If, max, mix, normalize, pow, texture, vec3 } from 'three/tsl';

import type { Assets } from '../assets/load-assets';
import { SUNLIGHT } from '../shading/colors';
import { ramp, type Scalar, uvFromTop, type Vec3 } from '../shading/nodes';
import type { Shading } from '../shading/shading';
import { FULLY_COVERED } from './site-map';

function sunGlint(shading: Shading, color: Vec3, outward: Vec3, toEye: Vec3) {
  const mirror = normalize(shading.toSun.add(toEye)).toVar();
  const glint = vec3(0).toVar();
  If(dot(outward, mirror).greaterThan(0.85), () => {
    const wave = normalize(outward.add(shading.noise3(outward.mul(120)).mul(0.12)));
    const reflection = pow(max(dot(wave, mirror), 0), 110);
    const fresnel = pow(dot(wave, toEye).max(0).oneMinus(), 5).mul(0.6).add(0.03);
    const sunnyShare = ramp(color.b, 0.012, 0.05);
    glint.assign(SUNLIGHT.mul(reflection).mul(fresnel).mul(sunnyShare).mul(0.8));
  });
  return glint;
}

export function withWater(
  { textures }: Assets,
  shading: Shading,
  ground: { color: Vec3; siteCover: Scalar; outward: Vec3; toEye: Vec3 },
) {
  const waterShare = float(0).toVar();
  If(ground.siteCover.lessThan(FULLY_COVERED), () => {
    const gloss = texture(textures.gloss, uvFromTop()).r;
    waterShare.assign(gloss.mul(ground.siteCover.oneMinus()));
  });
  const tint = mix(vec3(1), vec3(0.36, 0.66, 0.84), waterShare);
  const color = ground.color.mul(tint).toVar();
  If(waterShare.greaterThan(0.02), () => {
    color.addAssign(sunGlint(shading, color, ground.outward, ground.toEye).mul(waterShare));
  });
  return color;
}
