import { float, max, min, smoothstep, texture, uniform, vec2, vec4 } from 'three/tsl';
import { Matrix4, Quaternion, type Texture, Vector3 } from 'three/webgpu';

import type { BlenderPicture } from '../assets/load-assets';
import { distanceToEdge, ramp, type Scalar, spotInArea, type Vec3 } from './nodes';

function createWorldToEye({ eye, aim }: BlenderPicture) {
  const position = new Vector3(...eye);
  const rotation = new Quaternion(...aim);
  return new Matrix4().compose(position, rotation, new Vector3(1, 1, 1)).invert();
}

export function createProjection(
  picture: BlenderPicture,
  depths: Texture,
  allowedDepthError: number,
) {
  const { sides, area, depth, backgroundFrom } = picture;
  const { left, right, top, bottom } = sides;
  const { nearest, farthest } = depth;
  const worldToEye = uniform(createWorldToEye(picture));

  return ({
    position,
    trust,
    reachable = float(1),
  }: {
    position: Vec3;
    trust: Scalar;
    reachable?: Scalar;
  }) => {
    const seen = worldToEye.mul(vec4(position, 1)).xyz.toVar();
    const ahead = seen.z.negate();
    const distance = max(ahead, 0.01).toVar();
    const viewSpot = seen.xy
      .div(distance)
      .sub(vec2(left, top))
      .div(vec2(right - left, bottom - top))
      .toVar();
    const spot = spotInArea(viewSpot, area).toVar();
    const inView = smoothstep(0, 0.02, distanceToEdge(spot)).mul(smoothstep(0.02, 0.06, ahead));

    const ownDepth = min(distance, farthest)
      .sub(nearest)
      .div(farthest - nearest);
    const behindPicture = ownDepth.sub(texture(depths, spot).r).toVar();
    const seenShare = ramp(behindPicture, allowedDepthError, allowedDepthError * 0.4).mul(
      smoothstep(-0.02, -0.009, behindPicture),
    );
    const farShare = smoothstep(backgroundFrom * 0.94, backgroundFrom, distance);
    const blockedShare = smoothstep(0.02, 0.05, behindPicture);

    return {
      viewSpot,
      spot,
      pictureShare: max(seenShare.mul(reachable), trust).mul(inView),
      backgroundShare: blockedShare.mul(farShare).mul(reachable).mul(inView),
    };
  };
}
