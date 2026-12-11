// The Rapier physics world, shared by the client (prediction, offline driving) and the server
// (authoritative driving). Rapier ships as WebAssembly, so it must be initialized once before
// any world is created.
import RAPIER from '@dimforge/rapier3d-compat';
import type { DrivingConfig } from '../vehicles/index.ts';

export { RAPIER };

let ready: Promise<void> | undefined;

export function initPhysics(): Promise<void> {
  ready ??= RAPIER.init();
  return ready;
}

export function createPhysicsWorld(cfg: DrivingConfig['physics']): RAPIER.World {
  return new RAPIER.World({ x: 0, y: cfg.gravity, z: 0 });
}
