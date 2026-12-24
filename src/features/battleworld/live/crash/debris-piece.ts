import { Euler, MathUtils, type Matrix4, Quaternion, Vector3 } from 'three/webgpu';

export type Piece = {
  thrownAt: number;
  airtime: number;
  arcHeight: number;
  size: number;
  start: Vector3;
  end: Vector3;
  turnsInAir: Vector3;
};

export function readPiece(row: Float32Array): Piece {
  const [thrownAt, airtime, arcHeight, size, x0, y0, z0, x1, y1, z1, turnX, turnY, turnZ] = row;
  return {
    thrownAt,
    airtime,
    arcHeight,
    size,
    start: new Vector3(x0, y0, z0),
    end: new Vector3(x1, y1, z1),
    turnsInAir: new Vector3(turnX, turnY, turnZ),
  };
}

const FORWARD = new Vector3(1, 0, 0);

const position = new Vector3();
const rotation = new Quaternion();
const scale = new Vector3();
const outward = new Vector3();
const velocity = new Vector3();
const euler = new Euler();

function followArc({ start, end, arcHeight, size }: Piece, flown: number) {
  const aboveStraightLine = 4 * arcHeight * flown * (1 - flown);
  const restingOnGround = size * 0.35;
  position.lerpVectors(start, end, flown);
  outward.copy(position).normalize();
  position.addScaledVector(outward, aboveStraightLine + restingOnGround);
}

export function placeChunk(piece: Piece, moment: number, target: Matrix4) {
  const age = (moment - piece.thrownAt) / piece.airtime;
  const flown = MathUtils.clamp(age, 0, 1);
  const turned = flown ** 0.8;
  const { x, y, z } = piece.turnsInAir;

  followArc(piece, flown);
  rotation.setFromEuler(euler.set(x * turned, y * turned, z * turned));
  scale.setScalar(age >= 0 ? piece.size : 0);
  target.compose(position, rotation, scale);
}

export function placeSpark(piece: Piece, moment: number, target: Matrix4, streakLength: number) {
  const { start, end, arcHeight, size } = piece;
  const age = (moment - piece.thrownAt) / piece.airtime;
  const flown = MathUtils.clamp(age, 0, 1);
  const isBurning = age >= 0 && age <= 1;
  const brightness = isBurning ? 1 - age * 0.7 : 0;

  followArc(piece, flown);
  velocity.subVectors(end, start).addScaledVector(outward, 4 * arcHeight * (1 - 2 * flown));
  scale
    .set(velocity.length() * streakLength + size, size * 0.4, size * 0.4)
    .multiplyScalar(brightness);
  rotation.setFromUnitVectors(FORWARD, velocity.normalize());
  target.compose(position, rotation, scale);
}
