// Stand-in movement for the test room: a dot that drives and turns. Runs on the server
// (authoritative) and on the client (prediction) with the same fixed step, so both agree.
// Replaced by the vehicle rules of driving (M4) once they run on the server.
import type { ClientNetworkConfig } from './config.schema.ts';

export interface MoverPose {
  x: number;
  z: number;
  heading: number;
}

export interface MoverInput {
  readonly throttle: number;
  readonly steer: number;
}

function clampAxis(value: number): number {
  // NaN (e.g. from a malformed message) becomes 0, never poisons the position
  return value > 1 ? 1 : value < -1 ? -1 : value === value ? value : 0;
}

/** Advances `pose` in place by one step of `dtSeconds`. Pure apart from that. */
export function applyMoveInput(
  pose: MoverPose,
  input: MoverInput,
  dtSeconds: number,
  mover: ClientNetworkConfig['testMover'],
): void {
  const throttle = clampAxis(input.throttle);
  const steer = clampAxis(input.steer);
  pose.heading += steer * mover.turnRadiansPerSecond * dtSeconds;
  const distance = throttle * mover.speedMetersPerSecond * dtSeconds;
  pose.x += Math.sin(pose.heading) * distance;
  pose.z += Math.cos(pose.heading) * distance;
}
