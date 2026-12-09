// Atom: sky and ground ambient light.
import { HemisphereLight } from 'three';
import type { RenderConfig } from '@taxibe/shared';

export function createAmbient(cfg: RenderConfig): HemisphereLight {
  return new HemisphereLight(cfg.ambient.skyColor, cfg.ambient.groundColor, cfg.ambient.intensity);
}
