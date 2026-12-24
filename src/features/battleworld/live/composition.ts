import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { pass, rtt, screenUV, textureSize, vec2, vec4 } from 'three/tsl';
import {
  type PerspectiveCamera,
  RenderPipeline,
  type Scene,
  type TextureNode,
  UnsignedByteType,
  Vector2,
  type WebGPURenderer,
} from 'three/webgpu';

import type { Assets } from './assets/load-assets';
import { graded } from './shading/grading';
import type { Vec4 } from './shading/nodes';
import type { Blade } from './throne/blade';
import type { ThroneRoom } from './throne/throne-room';

const MIST_SCALE = 0.3;
const GLOW = { strength: 0.4, radius: 0.45, brighterThanSunlitRock: 1.3 };

function withoutGrain(picture: TextureNode): Vec4 {
  const pixel = vec2(1).div(textureSize(picture));
  const at = (x: number, y: number) => picture.sample(screenUV.add(pixel.mul(vec2(x, y))));
  return at(1, 0.4).add(at(-0.4, 1)).add(at(-1, -0.4)).add(at(0.4, -1)).div(4);
}

export function createComposition({
  assets,
  renderer,
  world,
  mist,
  camera,
  throneRoom,
  blade,
}: {
  assets: Assets;
  renderer: WebGPURenderer;
  world: Scene;
  mist: Scene;
  camera: PerspectiveCamera;
  throneRoom: ThroneRoom;
  blade: Blade;
}) {
  const { colors } = assets.textures;
  const worldPass = pass(world, camera, { samples: 0 });
  const mistPass = pass(mist, camera, { samples: 0 });
  mistPass.setResolutionScale(MIST_SCALE);
  const thronePass = pass(throneRoom.scene, throneRoom.camera, { samples: 0 });

  const mistLight = withoutGrain(mistPass.getTextureNode());
  const behindMist = worldPass.getTextureNode().mul(mistLight.a.oneMinus());
  const light = behindMist.add(mistLight);
  const glow = bloom(light, GLOW.strength, GLOW.radius, GLOW.brighterThanSunlitRock);
  const podSide = graded(vec4(light.rgb.add(glow.rgb), light.a), colors);
  const throneSide = graded(vec4(thronePass.getTextureNode().rgb.mul(0.8), 1), colors);

  const picture = rtt(blade.reveal(podSide, throneSide), null, null, {
    type: UnsignedByteType,
    depthBuffer: false,
  });
  const pipeline = new RenderPipeline(renderer, fxaa(picture));
  pipeline.outputColorTransform = false;

  const screen = new Vector2();

  const cropToBlade = () => {
    const { width, height } = renderer.getDrawingBufferSize(screen);
    const isWide = assets.shape === 'wide';
    const length = isWide ? width : height;
    const { start, end, black } = blade.extent();
    const podStart = length * Math.max(black, start - 0.02);
    const throneEnd = length * (end + 0.02);

    if (isWide) {
      worldPass.setScissor(podStart, 0, width, height);
      mistPass.setScissor(podStart, 0, width, height);
      thronePass.setScissor(0, 0, throneEnd, height);
    } else {
      worldPass.setScissor(0, podStart, width, height);
      mistPass.setScissor(0, podStart, width, height);
      thronePass.setScissor(0, 0, width, throneEnd);
    }
  };

  return {
    async compile(signal: AbortSignal) {
      signal.throwIfAborted();
      await Promise.all(
        [worldPass, mistPass, thronePass].map((scenePass) => scenePass.compileAsync(renderer)),
      );
    },
    render() {
      cropToBlade();
      pipeline.render();
    },
    async waitUntilDrawn() {
      // Reading a pixel back is the only wait for the graphics card three.js still offers.
      await renderer.readRenderTargetPixelsAsync(worldPass.renderTarget, 0, 0, 1, 1);
    },
  };
}
