import {
  attribute,
  cameraPosition,
  dot,
  float,
  Fn,
  If,
  length,
  max,
  mix,
  normalize,
  positionGeometry,
  positionWorld,
  pow,
  shadow,
  texture,
  uniform,
  vec3,
} from 'three/tsl';
import { type DirectionalLight, MeshBasicNodeMaterial } from 'three/webgpu';

import { progress } from '../../timeline';
import type { Assets } from '../assets/load-assets';
import type { Frame } from '../frame';
import { createMesh, RENDER_ORDER } from '../mesh';
import { frameUniforms } from '../shading/frame-uniforms';
import { discardInsideCabin } from '../shading/hull-shape';
import {
  bakedLight,
  decodeLight,
  facetNormal,
  ramp,
  type Scalar,
  uvFromTop,
  type Vec2,
  type Vec3,
} from '../shading/nodes';
import type { Shading } from '../shading/shading';
import { gravel, rockLayers } from './rock';
import { FULLY_COVERED, onSiteMap, pictureOfArea } from './site-map';
import { withWater } from './water';

const EMBER_COLOR = vec3(1, 0.22, 0.03);

export function createGround(assets: Assets, shading: Shading, sun: DirectionalLight) {
  const { world, textures, story } = assets;
  const { site } = story.meta;
  const siteDetail = uniform(0);
  const shadowStrength = uniform(0);
  const embers = uniform(0);
  const nose = uniform(0);

  const ploughed = (alongSlide: Scalar) => ramp(nose.sub(alongSlide).div(0.018), 0, 1);

  const describeGround = () => {
    const outward = normalize(positionGeometry);
    const toCamera = cameraPosition.sub(positionWorld);
    const { mapSpot, facing } = onSiteMap(shading, outward);
    const sitePicture = pictureOfArea(mapSpot, site.area, 0.05);
    const trenchPicture = pictureOfArea(mapSpot, site.trench, 0.012);

    const topShare = attribute<'float'>('top', 'float');
    const siteTopShare = topShare.mul(ramp(facing, 0.3, 0.4));
    const ploughedShare = ploughed(mapSpot.x);
    const siteCover = siteTopShare.mul(sitePicture.cover).mul(siteDetail).toVar();

    return {
      outward,
      toEye: normalize(toCamera),
      distance: length(toCamera),
      levelness: dot(facetNormal(), outward).toVar(),
      sideShare: topShare.oneMinus(),
      mapSpot,
      siteSpot: sitePicture.pictureSpot,
      siteCover,
      trenchSpot: trenchPicture.pictureSpot,
      trenchCover: siteCover.mul(trenchPicture.cover).mul(ploughedShare).toVar(),
      trenchShare: trenchPicture.cover.mul(siteTopShare).mul(ploughedShare),
    };
  };
  type Ground = ReturnType<typeof describeGround>;

  const siteColor = (spot: Vec2, levelness: Scalar) => {
    const color = bakedLight(textures.site, spot).toVar();
    const wallShare = ramp(levelness, 0.72, 0.42);
    If(wallShare.greaterThan(0), () => {
      const average = decodeLight(texture(textures.site, spot).level(float(5)).rgb);
      color.assign(mix(color, average.mul(rockLayers(shading)), wallShare));
    });
    return color;
  };

  const paintedColor = (ground: Ground) => {
    const color = vec3(0).toVar();
    If(ground.siteCover.lessThan(FULLY_COVERED), () => {
      color.assign(bakedLight(textures.atlas, uvFromTop()));
    });
    If(ground.siteCover.greaterThan(0), () => {
      const site = siteColor(ground.siteSpot, ground.levelness);
      color.assign(mix(color, site, ground.siteCover));
    });
    If(ground.trenchCover.greaterThan(0), () => {
      const trench = bakedLight(textures.trench, ground.trenchSpot);
      color.assign(mix(color, trench, ground.trenchCover));
    });
    return color;
  };

  const podShadow = () => {
    const shade = float(1).toVar();
    If(shadowStrength.greaterThan(0), () => {
      const inSun = vec3(shadow(sun) as unknown as Vec3).x;
      shade.assign(mix(float(1), inSun, shadowStrength.mul(0.68)));
    });
    return shade;
  };

  const brokenSides = ({ levelness, sideShare }: Ground) => {
    const underside = ramp(levelness, -0.7, -0.15).mul(0.92).add(0.08);
    const shade = mix(float(1), underside, sideShare).toVar();
    const bareRockShare = sideShare.mul(frameUniforms.groundFlatness).toVar();
    If(bareRockShare.greaterThan(0), () => {
      shade.mulAssign(mix(float(1), rockLayers(shading).mul(1.3), bareRockShare));
    });
    return shade;
  };

  const roundness = ({ outward, toEye }: Ground) => {
    const facingEye = pow(max(dot(outward, toEye), 0), 0.5);
    return mix(facingEye.mul(0.7).add(0.3), float(1), frameUniforms.cameraLanding);
  };

  const snowShade = (color: Vec3) => {
    const blueness = color.b.div(max(color.r, 0.001));
    const snowShare = ramp(blueness, 0.72, 0.92);
    return snowShare.mul(frameUniforms.cameraLanding).mul(-0.72).add(1);
  };

  const withoutBellies = (color: Vec3, { levelness, sideShare, distance }: Ground) => {
    const bellyShare = ramp(levelness, -0.1, -0.4).mul(sideShare);
    const farShare = ramp(distance, 0.4, 0.8);
    const hidden = bellyShare.mul(farShare).mul(frameUniforms.cameraLanding).mul(0.94);
    return mix(color, shading.eveningSky(float(0.02)).mul(0.4), hidden);
  };

  const emberGlow = ({ mapSpot, trenchSpot, trenchShare }: Ground) => {
    const freshShare = ramp(mapSpot.x.sub(nose).add(0.12).div(0.12), 0, 1);
    const heat = trenchShare.mul(freshShare).mul(embers).toVar();
    const glow = vec3(0).toVar();
    If(heat.greaterThan(0), () => {
      const ember = texture(textures.embers, trenchSpot).r;
      glow.assign(EMBER_COLOR.mul(ember.mul(heat)));
    });
    return glow;
  };

  const material = new MeshBasicNodeMaterial();

  material.positionNode = Fn(() => {
    const { mapSpot } = onSiteMap(shading, normalize(positionGeometry));
    const trenchDepth = attribute<'vec3'>('dug', 'vec3').mul(ploughed(mapSpot.x));
    return shading.flattened(positionGeometry).add(trenchDepth);
  })();

  material.colorNode = Fn(() => {
    discardInsideCabin();
    const ground = describeGround();
    const { outward, toEye, distance, siteCover } = ground;

    const color = paintedColor(ground).toVar();
    color.mulAssign(podShadow());
    color.mulAssign(brokenSides(ground));
    color.addAssign(shading.firelight(positionWorld, outward).mul(0.1));
    color.assign(withWater(assets, shading, { color, siteCover, outward, toEye }));
    color.mulAssign(gravel(shading, outward, distance));
    color.mulAssign(roundness(ground));
    color.mulAssign(snowShade(color));
    color.assign(shading.dimmed(color));
    color.assign(shading.hazed(color));
    color.assign(withoutBellies(color, ground));
    color.addAssign(emberGlow(ground));
    return color;
  })();

  return {
    mesh: createMesh(
      world.geometry('planet', ['uv', 'top', 'dug']),
      material,
      RENDER_ORDER.world.ground,
    ),
    update({ moment, flightPoint, fire }: Frame) {
      siteDetail.value = progress(moment, 'siteAppears');
      shadowStrength.value = progress(moment, 'shadowsAppear');
      nose.value = flightPoint.noseAlongSlide;
      embers.value = 10 * fire * (1 - 0.5 * progress(moment, 'trenchCools'));
    },
  };
}
