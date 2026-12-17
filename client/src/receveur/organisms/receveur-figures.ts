// Organism: every receveur drawn in their bus (or beside it, stepped out), from the synced
// `receveurs` entries and the buses' rendered poses, as the passengers' stand-in people (one
// instanced mesh: one draw call whatever the number of buses), each in the receveur's shirt
// (receveur.json figure) with skin and trousers from their session id.
import { Quaternion, Vector3, type Scene } from 'three';
import type { PassengersConfig, PoseFields, ReceveurConfig } from '@taxibe/shared';
import {
  busPointToWorld,
  busRotation,
  createPeopleMesh,
  personLook,
  type PersonLook,
} from '../../passengers/index.ts';

const UP = new Vector3(0, 1, 0);
const FIRST_CAPACITY = 8;

export interface FigurePlace {
  readonly sessionId: string;
  readonly bus: PoseFields;
  readonly x: number;
  /** Floor height in the bus's body frame. */
  readonly floorY: number;
  readonly z: number;
  readonly yaw: number;
}

export interface ReceveurFigures {
  /** Draws these figures this frame (the array may be reused by the caller). */
  update(places: readonly FigurePlace[]): void;
  dispose(): void;
}

export function createReceveurFigures(
  scene: Scene,
  people: PassengersConfig['people'],
  figure: ReceveurConfig['figure'],
): ReceveurFigures {
  const mesh = createPeopleMesh(scene, people, 'standing', 'ReceveurFigures', FIRST_CAPACITY);
  const looks = new Map<string, PersonLook>();
  const lookOf = (sessionId: string): PersonLook => {
    let look = looks.get(sessionId);
    if (!look)
      looks.set(sessionId, (look = { ...personLook(sessionId, people), shirt: figure.shirtColor }));
    return look;
  };
  const position = new Vector3();
  const rotation = new Quaternion();
  const facing = new Quaternion();

  return {
    update(places) {
      mesh.reserve(places.length);
      for (let i = 0; i < places.length; i++) {
        const place = places[i]!;
        busPointToWorld(place.bus, place.x, place.floorY, place.z, rotation, position);
        busRotation(place.bus, rotation).multiply(facing.setFromAxisAngle(UP, place.yaw));
        mesh.set(i, position, rotation, lookOf(place.sessionId));
      }
      mesh.show(places.length);
    },
    dispose: () => mesh.dispose(),
  };
}
