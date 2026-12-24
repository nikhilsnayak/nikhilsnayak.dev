import { attribute, dot, Fn, hash, instanceIndex, max, positionGeometry } from 'three/tsl';
import { MeshBasicNodeMaterial } from 'three/webgpu';

import type { Assets } from '../assets/load-assets';
import { MAGIC, SUNLIGHT } from '../shading/colors';
import { discardInsideCabin } from '../shading/hull-shape';
import { facetNormal } from '../shading/nodes';
import type { Shading } from '../shading/shading';
import { createCopies, standingOnGround } from './copies';

function createStoneMaterial(shading: Shading) {
  const material = new MeshBasicNodeMaterial();
  material.positionNode = standingOnGround(shading);
  material.colorNode = Fn(() => {
    discardInsideCabin();
    const inSun = attribute<'float'>('sunlight', 'float');
    const inMagic = attribute<'float'>('magic', 'float');
    const facingSun = max(dot(facetNormal(), shading.toSun), 0);
    const sunlight = shading.dimmed(SUNLIGHT.mul(facingSun.mul(inSun)));
    const light = sunlight.add(MAGIC.mul(inMagic.mul(0.7)));
    const color = shading.rockColor(hash(instanceIndex), positionGeometry);
    return shading.hazed(color.mul(light.div(Math.PI)));
  })();
  return material;
}

export function createStones({ world }: Assets, shading: Shading) {
  const material = createStoneMaterial(shading);
  const meshes = world.meta.stones.map((model) =>
    createCopies(world, { model, material, copyAttributes: ['magic'] }),
  );
  return { meshes };
}
