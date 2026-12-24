import {
  dot,
  Fn,
  hash,
  instanceIndex,
  max,
  mix,
  normalize,
  positionGeometry,
  positionWorld,
  vec3,
} from 'three/tsl';
import {
  DoubleSide,
  InstancedMesh,
  Matrix4,
  MeshBasicNodeMaterial,
  OctahedronGeometry,
} from 'three/webgpu';

import type { Assets, Debris } from '../assets/load-assets';
import type { Frame } from '../frame';
import { SUNLIGHT } from '../shading/colors';
import { discardInsideCabin } from '../shading/hull-shape';
import { facetNormal, ramp } from '../shading/nodes';
import type { Shading } from '../shading/shading';
import { type Piece, placeChunk, placeSpark, readPiece } from './debris-piece';

function createSparkMaterial() {
  const material = new MeshBasicNodeMaterial({ side: DoubleSide });
  const dull = vec3(1, 0.3, 0.05).mul(4);
  const bright = vec3(1, 0.58, 0.24).mul(12);
  material.colorNode = mix(dull, bright, hash(instanceIndex));
  return material;
}

function createSolidMaterial(look: Exclude<Debris['look'], 'spark'>, shading: Shading) {
  const chippedNormal = () => {
    const chips = shading.noise3(positionGeometry.mul(5));
    const smallChips = shading.noise3(positionGeometry.mul(14));
    const closeBy = ramp(positionGeometry.fwidth().length(), 0.09, 0.02);
    return normalize(
      facetNormal()
        .mul(0.75)
        .add(chips.mul(closeBy))
        .add(smallChips.mul(closeBy.mul(0.6))),
    );
  };

  const material = new MeshBasicNodeMaterial({ side: DoubleSide });
  material.colorNode = Fn(() => {
    discardInsideCabin();
    const isRock = look === 'rock';
    const normal = isRock ? chippedNormal() : facetNormal();
    const color = isRock
      ? shading.rockColor(hash(instanceIndex), positionGeometry.mul(0.5))
      : vec3(0.07);
    const sunlight = shading.dimmed(SUNLIGHT.mul(max(dot(normal, shading.toSun), 0)));
    const skylight = vec3(0.09, 0.07, 0.09);
    const firelight = shading.firelight(positionWorld, normal);
    return color.mul(sunlight.add(skylight).div(Math.PI).add(firelight));
  })();
  return material;
}

function placePiece(
  look: Debris['look'],
  piece: Piece,
  copy: number,
  moment: number,
  target: Matrix4,
) {
  if (look === 'spark') {
    const streakLength = 0.008 + 0.006 * (copy % 5);
    placeSpark(piece, moment, target, streakLength);
  } else {
    placeChunk(piece, moment, target);
  }
}

export function createDebris({ world, story }: Assets, shading: Shading) {
  const materials = {
    rock: createSolidMaterial('rock', shading),
    plate: createSolidMaterial('plate', shading),
    spark: createSparkMaterial(),
  };

  const groups = story.meta.debris.map(({ model, look }) => {
    const pieces = story.rows(`debris.${model}`).map(readPiece);
    const geometry = look === 'spark' ? new OctahedronGeometry() : world.geometry(model);
    const mesh = new InstancedMesh(geometry, materials[look], pieces.length);
    mesh.castShadow = look !== 'spark';
    return { look, pieces, mesh };
  });

  const landings = groups.flatMap(({ pieces }) =>
    pieces.map(({ thrownAt, airtime }) => thrownAt + airtime),
  );
  const lastLanding = Math.max(...landings);
  const matrix = new Matrix4();
  let placedAt: number | undefined;

  const placeAll = (moment: number) => {
    for (const { look, pieces, mesh } of groups) {
      pieces.forEach((piece, copy) => {
        placePiece(look, piece, copy, moment, matrix);
        mesh.setMatrixAt(copy, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };

  return {
    meshes: groups.map(({ mesh }) => mesh),
    update({ moment, phase }: Frame) {
      const hasCrashed = phase !== 'falling';
      for (const { mesh } of groups) mesh.visible = hasCrashed;

      const movingMoment = Math.min(moment, lastLanding);
      if (hasCrashed && movingMoment !== placedAt) {
        placeAll(movingMoment);
        placedAt = movingMoment;
      }
    },
  };
}
