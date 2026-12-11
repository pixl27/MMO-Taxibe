// The input that stops a bus whose driver dropped (design notes 1.6), until the AI crew member
// (phase 3) can drive it: brake while it still moves forward, then hold it with the handbrake
// (the brake pedal would reverse it once stopped). It stops where it is for now; pulling over to
// the curb needs the road data of NPC traffic (M11).
import type { MoveCommand } from '../networking/events.ts';

/** What pullOverCommand reads of a vehicle: its rotation and velocity (as synced). */
export interface PullOverVehicle {
  readonly qx: number;
  readonly qy: number;
  readonly qz: number;
  readonly qw: number;
  readonly vx: number;
  readonly vz: number;
}

const BRAKE: MoveCommand = { throttle: -1, steer: 0, handbrake: false, reset: false };
const HOLD: MoveCommand = { throttle: 0, steer: 0, handbrake: true, reset: false };

/** Speed along the vehicle's forward axis (+Z of its body). Unit: m/s, negative backwards. */
export function forwardSpeed(v: PullOverVehicle): number {
  const fx = 2 * (v.qx * v.qz + v.qw * v.qy);
  const fz = 1 - 2 * (v.qx * v.qx + v.qy * v.qy);
  return v.vx * fx + v.vz * fz;
}

export function pullOverCommand(
  vehicle: PullOverVehicle,
  stopSpeedMetersPerSecond: number,
): MoveCommand {
  return forwardSpeed(vehicle) > stopSpeedMetersPerSecond ? BRAKE : HOLD;
}
