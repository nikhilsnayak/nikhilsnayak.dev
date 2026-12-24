import {
  attribute,
  cameraPosition,
  Fn,
  length,
  max,
  normalize,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import { BufferGeometry, DoubleSide, Float32BufferAttribute } from 'three/webgpu';

import type { Assets } from '../assets/load-assets';
import { createMesh, RENDER_ORDER } from '../mesh';
import { frameUniforms } from '../shading/frame-uniforms';
import { createGlowMaterial } from '../shading/glow-material';
import { ramp } from '../shading/nodes';
import type { Shading } from '../shading/shading';

function createBoltsGeometry({ world }: Assets) {
  const { boltPoints } = world.meta;
  const points = world.rows('bolts');
  const position: number[] = [];
  const width: number[] = [];
  const ahead: number[] = [];
  const side: number[] = [];
  const bolt: number[] = [];
  const index: number[] = [];

  points.forEach(([x, y, z, pointWidth], i) => {
    const pointInBolt = i % boltPoints;
    const isFirst = pointInBolt === 0;
    const isLast = pointInBolt === boltPoints - 1;
    const before = isFirst ? points[i] : points[i - 1];
    const after = isLast ? points[i] : points[i + 1];

    for (const edge of [-1, 1]) {
      position.push(x, y, z);
      width.push(pointWidth);
      ahead.push(after[0] - before[0], after[1] - before[1], after[2] - before[2]);
      side.push(edge);
      bolt.push(Math.floor(i / boltPoints));
    }

    if (!isFirst) {
      const left = i * 2;
      const right = left + 1;
      const leftBefore = left - 2;
      const rightBefore = left - 1;
      index.push(leftBefore, rightBefore, left);
      index.push(rightBefore, right, left);
    }
  });

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('width', new Float32BufferAttribute(width, 1));
  geometry.setAttribute('ahead', new Float32BufferAttribute(ahead, 3));
  geometry.setAttribute('side', new Float32BufferAttribute(side, 1));
  geometry.setAttribute('bolt', new Float32BufferAttribute(bolt, 1));
  geometry.setIndex(index);
  return geometry;
}

export function createBolts(assets: Assets, { flattened, noise }: Shading) {
  const point = attribute<'vec3'>('position', 'vec3');
  const width = attribute<'float'>('width', 'float');
  const ahead = attribute<'vec3'>('ahead', 'vec3');
  const side = attribute<'float'>('side', 'float');
  const bolt = attribute<'float'>('bolt', 'float');
  const toCamera = cameraPosition.sub(point);
  const aboutOnePixel = length(toCamera).mul(0.00045);
  const visibleWidth = max(width, aboutOnePixel);

  const material = createGlowMaterial('add');
  material.side = DoubleSide;
  material.positionNode = Fn(() => {
    const sideways = normalize(ahead.cross(toCamera)).mul(side.mul(visibleWidth));
    const wobble = noise(point.mul(16).add(vec3(frameUniforms.time.mul(0.7), bolt, 0))).sub(0.5);
    const outward = normalize(point).mul(wobble.mul(0.014));
    return flattened(point).add(sideways).add(outward);
  })();
  material.colorNode = Fn(() => {
    const faintness = varying(width.div(visibleWidth));
    const pulse = varying(noise(point.mul(4).add(vec3(0, frameUniforms.time.mul(2.4), bolt))));
    const brightness = ramp(pulse, 0.5, 0.76).mul(2).add(0.05);
    return vec4(vec3(0.16, 1, 0.4).mul(faintness.mul(1.5)).mul(brightness), 1);
  })();

  const geometry = createBoltsGeometry(assets);
  return { mesh: createMesh(geometry, material, RENDER_ORDER.world.bolts) };
}
