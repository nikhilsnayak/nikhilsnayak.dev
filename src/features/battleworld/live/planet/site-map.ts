import { dot, float, max, min, vec2 } from 'three/tsl';

import type { GroundArea } from '../assets/load-assets';
import { ramp, type Vec2, type Vec3 } from '../shading/nodes';
import type { Shading } from '../shading/shading';

export const FULLY_COVERED = 0.999;

export function onSiteMap({ siteAxes }: Shading, outward: Vec3) {
  const { up, alongSlide, acrossSlide } = siteAxes;
  const facing = dot(outward, up);
  const depth = max(facing, 0.05);
  const mapSpot = vec2(dot(outward, alongSlide).div(depth), dot(outward, acrossSlide).div(depth));
  return { mapSpot, facing };
}

export function pictureOfArea(mapSpot: Vec2, area: GroundArea, softEdge: number) {
  const { alongStart, alongEnd, acrossStart, acrossEnd } = area;
  const alongShare = mapSpot.x.sub(alongStart).div(alongEnd - alongStart);
  const acrossShare = mapSpot.y.sub(acrossStart).div(acrossEnd - acrossStart);
  const toAlongEdge = min(mapSpot.x.sub(alongStart), float(alongEnd).sub(mapSpot.x));
  const toAcrossEdge = min(mapSpot.y.sub(acrossStart), float(acrossEnd).sub(mapSpot.y));
  return {
    pictureSpot: vec2(alongShare, acrossShare.oneMinus()),
    cover: ramp(min(toAlongEdge, toAcrossEdge), 0, softEdge),
  };
}
