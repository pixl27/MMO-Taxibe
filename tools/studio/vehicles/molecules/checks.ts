// Molecule: the editor's checks before saving (design notes 7.11): the shared shape checks, plus
// every passenger spot within the receveur's reach of the floor, standing places on the floor, the
// floor in one piece and reachable from a door, no overlapping spots. Pure: interior in, problems out.
import {
  distanceToFloor,
  interiorProblems,
  onFloor,
  spotFillOrder,
  type VehicleInterior,
} from '@taxibe/shared';
import { connectedGroups } from '../atoms/geometry.ts';
import type { Selection } from './interior-doc.ts';

export interface CheckOptions {
  /** How far from the floor the receveur reaches to collect a fare (client/receveur.json). */
  readonly reachMeters: number;
  /** How far from the floor a door may be (it is where riders step on). */
  readonly doorMaxDistanceFromFloor: number;
  /** Two spots closer than this (horizontally, at the same level) overlap. */
  readonly minSpotGap: number;
  /** Spots whose heights differ less than this are at the same level. */
  readonly sameLevelHeight: number;
}

export interface Problem {
  readonly message: string;
  /** What to select to fix it, when it's about one thing. */
  readonly target?: Selection;
}

export function checkInterior(interior: VehicleInterior, options: CheckOptions): Problem[] {
  const problems: Problem[] = interiorProblems(interior).map((message) => ({ message }));
  const { walkable, doors, spots } = interior;

  if (walkable.length === 0) problems.push({ message: 'Draw a walkable floor' });
  walkable.forEach((polygon, index) => {
    if (polygon.length < 3)
      problems.push({
        message: `Floor ${index + 1} needs at least 3 points`,
        target: { kind: 'floor', index },
      });
  });
  const usable = walkable.filter((polygon) => polygon.length >= 3);
  if (usable.length === 0) return problems;

  const groups = connectedGroups(walkable);
  if (groups.length > 1) {
    for (const group of groups.slice(1))
      problems.push({
        message: `Floor ${group[0]! + 1} doesn't touch the rest of the floor`,
        target: { kind: 'floor', index: group[0]! },
      });
  }

  if (doors.length === 0) problems.push({ message: 'Place at least one door' });
  doors.forEach((door, index) => {
    if (
      distanceToFloor(interior, door.position[0], door.position[1]) >
      options.doorMaxDistanceFromFloor
    )
      problems.push({
        message: `Door "${door.id}" is not on the edge of the floor`,
        target: { kind: 'door', index },
      });
  });

  if (spots.length === 0) problems.push({ message: 'Place at least one seat or standing place' });
  const label = spotLabels(interior);
  spots.forEach((spot, index) => {
    const [x, , z] = spot.position;
    const target: Selection = { kind: 'spot', index };
    if (spot.kind === 'stand' && !onFloor(interior, x, z))
      problems.push({ message: `${label(index)} is not on the floor`, target });
    else if (distanceToFloor(interior, x, z) > options.reachMeters)
      problems.push({
        message: `${label(index)} is out of the receveur's reach (${options.reachMeters} m from the floor)`,
        target,
      });
  });
  for (let i = 0; i < spots.length; i++) {
    for (let j = i + 1; j < spots.length; j++) {
      const a = spots[i]!.position;
      const b = spots[j]!.position;
      if (
        Math.abs(a[1] - b[1]) < options.sameLevelHeight &&
        Math.hypot(a[0] - b[0], a[2] - b[2]) < options.minSpotGap
      )
        problems.push({
          message: `${label(i)} and ${label(j)} overlap`,
          target: { kind: 'spot', index: j },
        });
    }
  }
  return problems;
}

/** Names spots by their fill order, as the editor lists them: "Seat #1", "Standing place #15". */
export function spotLabels(interior: Pick<VehicleInterior, 'spots'>): (index: number) => string {
  const rank = new Map(spotFillOrder(interior).map((index, order) => [index, order + 1]));
  return (index) =>
    `${interior.spots[index]?.kind === 'stand' ? 'Standing place' : 'Seat'} #${rank.get(index) ?? '?'}`;
}
