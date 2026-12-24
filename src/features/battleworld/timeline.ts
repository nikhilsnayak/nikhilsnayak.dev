export const LAST_MOMENT = 2.75;

export const STILL_ENDING_FROM = 2.2;

export const FIRST_HIT = 1.86;
export const SECOND_HIT = 1.945;

export const SHADOW_CASTERS_START_MOVING = 1.69;
export const SHADOW_CASTERS_SETTLE = 2.25;

export const PLACES_FROM_GROUND_APPEAR = 1.572;
export const PLACES_FROM_ORBIT_DISAPPEAR = 1.94;

const CUES = {
  podLightSoftens: [0.4, 0.9],
  skyStartsToBrighten: [1.2, 1.6],
  skyFinishesBrightening: [1.55, 1.82],
  alarmStarts: [1.6, 1.7],
  siteAppears: [1.64, 1.74],
  placesShowWear: [1.64, 1.81],
  shadowsAppear: [1.71, 1.785],
  cameraLands: [1.76, 1.88],

  glassBreaks: [FIRST_HIT, FIRST_HIT + 0.012],
  duskFalls: [FIRST_HIT, 2.36],
  pageDarkens: [1.88, 2.08],
  hullTears: [SECOND_HIT, SECOND_HIT + 0.012],
  smokeRises: [SECOND_HIT, SECOND_HIT + 0.1],
  fireDiesDown: [SECOND_HIT, SECOND_HIT + 0.2],
  trenchCools: [2.05, 2.25],
  wreckIsLit: [2.08, 2.22],

  cabinPictureAppears: [2.3, 2.46],
  hazeFillsCabin: [2.36, 2.44],
  smokeClears: [2.36, 2.48],
  podLightDims: [2.38, 2.56],
  cameraSettles: [2.45, 2.57],
  dimmedPictureLightsUp: [2.45, 2.58],
  hazeClears: [2.535, 2.6],
  cabinHidesOutside: [2.545, 2.58],
  podLightReturns: [2.58, 2.7],
  cameraEntersCabin: [2.588, 2.6],

  bladeCrosses: [2.61, 2.7],
  throneCameraArrives: [2.61, 2.75],
  eyesOpen: [2.7, 2.74],
} as const;

type Cue = keyof typeof CUES;

export function steadyProgress(moment: number, cue: Cue) {
  const [start, end] = CUES[cue];
  const share = (moment - start) / (end - start);
  return Math.min(Math.max(share, 0), 1);
}

function eased(share: number) {
  return share * share * (3 - 2 * share);
}

export function progress(moment: number, cue: Cue) {
  return eased(steadyProgress(moment, cue));
}

const GLIDE_STARTS_AFTER_SECONDS = 0.8;
const GLIDE_SECONDS = 1.6;

export function shareTakenOver(time: number) {
  const share = (time - GLIDE_STARTS_AFTER_SECONDS) / GLIDE_SECONDS;
  return eased(Math.min(Math.max(share, 0), 1));
}
