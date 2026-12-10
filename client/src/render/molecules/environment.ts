// Molecule: sky color, fog, ambient light and sun, as one unit that follows the player.
import { Color, FogExp2, Group, Object3D, type Scene, type Vector3 } from 'three';
import type { RenderConfig } from '@taxibe/shared';
import { createAmbient } from '../atoms/ambient.ts';
import { createSun, sunOffset } from '../atoms/sun.ts';

export interface Environment {
  /** Moves the sun (and its shadow box) to keep `point` in the middle. */
  follow(point: Vector3): void;
}

export function createEnvironment(scene: Scene, cfg: RenderConfig): Environment {
  scene.background = new Color(cfg.skyColor);
  scene.fog = new FogExp2(cfg.fog.color, cfg.fog.density);
  const group = new Group();
  group.name = 'Environment';
  const sun = createSun(cfg);
  const target = new Object3D();
  sun.target = target;
  group.add(createAmbient(cfg), sun, target);
  scene.add(group);
  const offset = sunOffset(cfg.sun);
  return {
    follow(point) {
      target.position.copy(point);
      sun.position.copy(point).add(offset);
    },
  };
}
