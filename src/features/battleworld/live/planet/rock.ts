import { dot, float, If, mix, positionGeometry } from 'three/tsl';

import { ramp, type Scalar, type Vec3 } from '../shading/nodes';
import type { Shading } from '../shading/shading';

export function rockLayers({ siteAxes, toSun, noise }: Shading) {
  const { up } = siteAxes;
  const closeBy = ramp(positionGeometry.fwidth().length(), 0.0022, 0.0009);
  const layers = noise(positionGeometry.mul(48).add(up.mul(dot(positionGeometry, up).mul(110))));
  const lump = noise(positionGeometry.mul(120));
  const lumpTowardsSun = noise(positionGeometry.add(toSun.mul(0.0018)).mul(120));
  const relief = lump.sub(lumpTowardsSun).mul(2.2);
  const grain = mix(float(0.5), noise(positionGeometry.mul(420)), closeBy).mul(0.6);
  const crust = relief.add(grain).add(0.55).max(0.12);
  return layers.mul(0.5).add(0.55).mul(crust);
}

export function gravel({ toSun, noise }: Shading, outward: Vec3, distance: Scalar) {
  const shade = float(1).toVar();
  const closeBy = ramp(distance, 0.6, 0.2);
  If(closeBy.greaterThan(0), () => {
    const lump = noise(outward.mul(190)).toVar();
    const lumpTowardsSun = noise(outward.add(toSun.mul(0.0012)).mul(190));
    const grain = noise(outward.mul(610));
    const relief = lump
      .sub(lumpTowardsSun)
      .mul(2.6)
      .add(grain.sub(0.5).mul(0.9))
      .add(lump.sub(0.5).mul(0.5));
    shade.assign(relief.mul(closeBy).mul(0.7).add(1).max(0.3));
  });
  return shade;
}
