// A vehicle snapshot as flat number fields, the way networking's PlayerState carries it over the
// wire. The server writes them after each step; the client's prediction reads them back.
import type { VehicleSnapshot } from './vehicle-body.ts';

export interface VehicleStateFields {
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  vx: number;
  vy: number;
  vz: number;
  wx: number;
  wy: number;
  wz: number;
  steer: number;
}

export function writeStateFields(target: VehicleStateFields, s: VehicleSnapshot): void {
  target.x = s.position.x;
  target.y = s.position.y;
  target.z = s.position.z;
  target.qx = s.quaternion.x;
  target.qy = s.quaternion.y;
  target.qz = s.quaternion.z;
  target.qw = s.quaternion.w;
  target.vx = s.linearVelocity.x;
  target.vy = s.linearVelocity.y;
  target.vz = s.linearVelocity.z;
  target.wx = s.angularVelocity.x;
  target.wy = s.angularVelocity.y;
  target.wz = s.angularVelocity.z;
  target.steer = s.steer;
}

/** The snapshot in `source`. The quaternion is renormalized (it is quantized on the wire). */
export function readStateFields(source: Readonly<VehicleStateFields>): VehicleSnapshot {
  const length = Math.hypot(source.qx, source.qy, source.qz, source.qw) || 1;
  return {
    position: { x: source.x, y: source.y, z: source.z },
    quaternion: {
      x: source.qx / length,
      y: source.qy / length,
      z: source.qz / length,
      w: source.qw / length,
    },
    linearVelocity: { x: source.vx, y: source.vy, z: source.vz },
    angularVelocity: { x: source.wx, y: source.wy, z: source.wz },
    steer: source.steer,
  };
}
