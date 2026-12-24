import { attribute, positionGeometry } from 'three/tsl';

import { frameUniforms } from '../shading/frame-uniforms';

export function crushedPosition() {
  const dent = attribute<'vec3'>('dent', 'vec3');
  return positionGeometry.add(dent.mul(frameUniforms.hullCrush));
}
