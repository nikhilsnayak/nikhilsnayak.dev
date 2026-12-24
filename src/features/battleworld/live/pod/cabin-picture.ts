import { clamp, float, Fn, If, length, max, mix, smoothstep, uniform, vec2, vec4 } from 'three/tsl';

import { progress } from '../../timeline';
import type { Assets } from '../assets/load-assets';
import type { Frame } from '../frame';
import { CABIN_DARK } from '../shading/colors';
import { frameUniforms } from '../shading/frame-uniforms';
import {
  bakedLight,
  distanceToEdge,
  ramp,
  type Scalar,
  spotInArea,
  type Vec2,
  type Vec3,
} from '../shading/nodes';
import { createProjection } from '../shading/projection';

const BLINK_EVERY = 5.3;
const BLINK_SECONDS = 0.24;

function blinkAt(time: number) {
  const sinceBlink = time % BLINK_EVERY;
  if (sinceBlink > BLINK_SECONDS) return 0;
  return Math.sin((sinceBlink / BLINK_SECONDS) * Math.PI);
}

export function createCabinPicture({ textures, story }: Assets) {
  const { eyes, ...view } = story.meta.cabinView;
  const project = createProjection(view, textures.cabinDepth, 0.008);
  const appeared = uniform(0);
  const cameraEntersCabin = uniform(0);
  const outsideHidden = uniform(0);
  const lidsShut = uniform(1);

  const lightAt = (spot: Vec2, viewSpot: Vec2) => {
    const light = bakedLight(textures.cabin, spot).toVar();
    const eyeSpot = spotInArea(viewSpot, eyes).toVar();
    const fromOpenToHalf = clamp(lidsShut.mul(2), 0, 1);
    const aroundEyes = smoothstep(0, 0.16, distanceToEdge(eyeSpot));
    const lidShare = fromOpenToHalf.mul(aroundEyes).toVar();
    If(lidShare.greaterThan(0), () => {
      const insideHalf = clamp(eyeSpot.y, 0.01, 0.99);
      const halfShut = bakedLight(textures.lids, vec2(eyeSpot.x, insideHalf.div(2)));
      const shut = bakedLight(textures.lids, vec2(eyeSpot.x, insideHalf.div(2).add(0.5)));
      const fromHalfToShut = clamp(lidsShut.mul(2).sub(1), 0, 1);
      light.assign(mix(light, mix(halfShut, shut, fromHalfToShut), lidShare));
    });
    return light;
  };

  const panelGlow = (light: Vec3) => {
    const redness = light.r.div(max(light.g, 0.002));
    const panelShare = smoothstep(4, 9, redness);
    return mix(float(1.3), frameUniforms.alarm.mul(0.5).add(0.68), panelShare);
  };

  const topFade = (spot: Vec2): Scalar => {
    const reachesTop = view.area.top === 0;
    if (reachesTop) return float(1);
    return mix(float(1), smoothstep(0, 0.26, spot.y), cameraEntersCabin);
  };

  const lookUp = (position: Vec3) => {
    const fromMiddle = length(vec2(position.y, position.z.div(0.74)));
    const indoorsShare = ramp(fromMiddle, 0.5, 0.46);
    const { viewSpot, spot, pictureShare, backgroundShare } = project({
      position,
      trust: cameraEntersCabin,
      reachable: indoorsShare,
    });
    const light = lightAt(spot, viewSpot);
    return {
      spot,
      light: light.mul(panelGlow(light)).mul(topFade(spot)),
      pictureShare: pictureShare.mul(appeared),
      backgroundShare: backgroundShare.mul(appeared).toVar(),
    };
  };

  return {
    onCabin: (position: Vec3, ownColor: Vec3) =>
      Fn(() => {
        const color = ownColor.toVar();
        If(appeared.greaterThan(0), () => {
          const { spot, light, pictureShare, backgroundShare } = lookUp(position);
          If(backgroundShare.greaterThan(0), () => {
            const background = bakedLight(textures.cabinBackground, spot).mul(1.3);
            color.assign(mix(color, background, backgroundShare));
          });
          color.assign(mix(color, light, pictureShare));
        });
        return color;
      })(),
    onHair: (position: Vec3, ownColor: Vec3) =>
      Fn(() => {
        const color = ownColor.toVar();
        If(appeared.greaterThan(0), () => {
          const { light, pictureShare } = lookUp(position);
          const darkShare = ramp(max(light.r, light.g, light.b), 0.1, 0.04);
          color.assign(mix(color, light, pictureShare.mul(darkShare)));
        });
        return color;
      })(),
    onBackdrop: (position: Vec3) =>
      Fn(() => {
        const { light, pictureShare } = lookUp(position);
        const color = mix(CABIN_DARK, light, pictureShare.mul(cameraEntersCabin));
        return vec4(color.mul(outsideHidden), outsideHidden);
      })(),
    update({ moment, time }: Frame) {
      appeared.value = progress(moment, 'cabinPictureAppears');
      cameraEntersCabin.value = progress(moment, 'cameraEntersCabin');
      outsideHidden.value = progress(moment, 'cabinHidesOutside');
      const asleep = 1 - progress(moment, 'eyesOpen');
      lidsShut.value = Math.max(asleep, blinkAt(time));
    },
  };
}

export type CabinPicture = ReturnType<typeof createCabinPicture>;
