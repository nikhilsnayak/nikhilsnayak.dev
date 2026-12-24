import { vec3 } from 'three/tsl';

export const SUN_COLOR = [1, 0.93, 0.84] as const;
export const SUN_POWER = 7.2;
export const FIRE_COLOR = [1, 0.42, 0.12] as const;

export const SUNLIGHT = vec3(...SUN_COLOR).mul(SUN_POWER);
export const MAGIC = vec3(0.055, 0.95, 0.27);
export const DUSK = vec3(0.42, 0.29, 0.52);
export const CABIN_DARK = vec3(0.006, 0.003, 0.005);
