import { mix, mx_fractal_noise_float, normalize, positionLocal, smoothstep, vec3 } from 'three/tsl';
import {
  BackSide,
  Mesh,
  MeshBasicNodeMaterial,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  type WebGPURenderer,
} from 'three/webgpu';

export function createReflections(renderer: WebGPURenderer) {
  const clouds = mx_fractal_noise_float(normalize(positionLocal).mul(1.7), 4);
  const material = new MeshBasicNodeMaterial({ side: BackSide });
  material.colorNode = mix(
    vec3(0.004, 0.005, 0.007),
    vec3(0.16, 0.19, 0.24),
    smoothstep(-0.2, 0.35, clouds),
  );
  const surroundings = new Scene();
  surroundings.add(new Mesh(new SphereGeometry(5, 32, 16), material));

  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(surroundings, 0.02);
  generator.dispose();
  return texture;
}
