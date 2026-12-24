import { LinearInterpolant, Quaternion, QuaternionLinearInterpolant, Vector3 } from 'three/webgpu';

import type { Assets } from './assets/load-assets';

export type Placement = { position: Vector3; rotation: Quaternion };

export function createFlightPath({ story }: Assets) {
  const moments = story.table('moments').data;

  const numberTrack = (name: string) => {
    const track = new LinearInterpolant(moments, story.table(name).data, 1);
    return (moment: number): number => track.evaluate(moment)[0];
  };

  const positionTrack = (name: string) => {
    const track = new LinearInterpolant(moments, story.table(`${name}.position`).data, 3);
    return (moment: number) => new Vector3().fromArray(track.evaluate(moment));
  };

  const placementTrack = (name: string) => {
    const positionAt = positionTrack(name);
    const rotations = story.table(`${name}.rotation`).data;
    const track = new QuaternionLinearInterpolant(moments, rotations, 4);
    return (moment: number): Placement => ({
      position: positionAt(moment),
      rotation: new Quaternion().fromArray(track.evaluate(moment)),
    });
  };

  const cameraAt = placementTrack('camera');
  const zoomAt = numberTrack('camera.zoom');
  const frontAt = placementTrack('front');
  const tailAt = placementTrack('tail');
  const finAt = placementTrack('fin');
  const podSizeAt = numberTrack('podSize');
  const podLightAt = positionTrack('podLight');
  const podLightPowerAt = numberTrack('podLight.power');
  const skyLightAt = positionTrack('skyLight');
  const smokeAt = positionTrack('smoke');
  const heatAt = numberTrack('heat');
  const thrustAt = numberTrack('thrust');
  const noseAt = numberTrack('nose');
  const flatnessAt = numberTrack('flatness');

  return {
    at: (moment: number) => ({
      camera: { ...cameraAt(moment), zoom: zoomAt(moment) },
      front: frontAt(moment),
      tail: tailAt(moment),
      fin: finAt(moment),
      podSize: podSizeAt(moment),
      podLight: { position: podLightAt(moment), power: podLightPowerAt(moment) },
      skyLight: { position: skyLightAt(moment) },
      smoke: { position: smokeAt(moment) },
      heat: heatAt(moment),
      thrust: thrustAt(moment),
      noseAlongSlide: noseAt(moment),
      groundFlatness: flatnessAt(moment),
    }),
  };
}

export type FlightPoint = ReturnType<ReturnType<typeof createFlightPath>['at']>;
