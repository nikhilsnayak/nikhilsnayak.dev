import { attribute, positionGeometry } from 'three/tsl';
import { BackSide, DoubleSide, MeshBasicNodeMaterial, SphereGeometry } from 'three/webgpu';

import { progress } from '../../timeline';
import type { Assets } from '../assets/load-assets';
import type { Frame } from '../frame';
import { createMesh, RENDER_ORDER } from '../mesh';
import { createGlowMaterial } from '../shading/glow-material';
import { decodeLight } from '../shading/nodes';
import type { CabinPicture } from './cabin-picture';

export function createPilot({ world, story }: Assets, picture: CabinPicture) {
  const ownColor = decodeLight(attribute<'vec3'>('tint', 'vec3'));

  const bodyMaterial = new MeshBasicNodeMaterial({ side: DoubleSide });
  bodyMaterial.colorNode = picture.onCabin(positionGeometry, ownColor);
  const body = createMesh(world.geometry('man', ['tint']), bodyMaterial);

  const hairMaterial = new MeshBasicNodeMaterial({ side: DoubleSide });
  hairMaterial.colorNode = picture.onHair(positionGeometry, ownColor);
  const hair = createMesh(world.geometry('hair', ['tint']), hairMaterial);

  const backdropMaterial = createGlowMaterial('cover');
  backdropMaterial.side = BackSide;
  backdropMaterial.colorNode = picture.onBackdrop(positionGeometry);
  const aroundLastView = new SphereGeometry(1, 24, 16).translate(...story.meta.cabinView.eye);
  const backdrop = createMesh(aroundLastView, backdropMaterial, RENDER_ORDER.world.cabinDark);

  return {
    meshes: [body, hair, backdrop],
    update({ moment }: Frame) {
      backdrop.visible = progress(moment, 'cabinHidesOutside') > 0;
    },
  };
}
