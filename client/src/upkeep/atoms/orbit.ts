// Atom: the garage camera's math. It orbits the vehicle, glides to each section's view the short
// way round, adds what the player drags, and never goes through a wall. Pure.
import type { GarageLevel } from '@taxibe/shared';

type CameraData = GarageLevel['camera'];
export type Shot = CameraData['shots'][keyof CameraData['shots']];
type Triple = readonly [number, number, number];

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** `to` as the angle closest to `from` (a full turn more or less is the same view). */
export function nearestTurn(from: number, to: number): number {
  return to + Math.round((from - to) / (2 * Math.PI)) * 2 * Math.PI;
}

/** `view` moved towards `goal`; `t` is 0 (stay) to 1 (arrive). */
export function glide(view: Shot, goal: Shot, t: number): Shot {
  const mix = (a: number, b: number): number => a + (b - a) * t;
  return {
    yaw: mix(view.yaw, nearestTurn(view.yaw, goal.yaw)),
    pitch: mix(view.pitch, goal.pitch),
    distance: mix(view.distance, goal.distance),
    target: [
      mix(view.target[0], goal.target[0]),
      mix(view.target[1], goal.target[1]),
      mix(view.target[2], goal.target[2]),
    ],
  };
}

export function dragged(shot: Shot, dx: number, dy: number, camera: CameraData): Shot {
  return {
    ...shot,
    yaw: shot.yaw - dx * camera.dragRadiansPerPixel,
    pitch: clamp(shot.pitch + dy * camera.dragRadiansPerPixel, camera.pitchMin, camera.pitchMax),
  };
}

/** Where the camera stands for this view: around the vehicle, never in it, and inside the room. */
export function cameraPosition(shot: Shot, size: Triple, camera: CameraData): Triple {
  const { wallMargin: margin, keepOut } = camera;
  const flat = Math.cos(shot.pitch) * shot.distance;
  const halfX = size[0] / 2 - margin;
  const halfZ = size[2] / 2 - margin;
  const x = shot.target[0] + Math.sin(shot.yaw) * flat;
  const z = shot.target[2] + Math.cos(shot.yaw) * flat;
  // Inside the ellipse around the vehicle: straight out to its edge
  const out = 1 / Math.min(1, Math.hypot(x / keepOut[0], z / keepOut[1]) || 1);
  return [
    clamp(x * out, -halfX, halfX),
    clamp(shot.target[1] + Math.sin(shot.pitch) * shot.distance, 0.2, size[1] - margin / 2),
    clamp(z * out, -halfZ, halfZ),
  ];
}
