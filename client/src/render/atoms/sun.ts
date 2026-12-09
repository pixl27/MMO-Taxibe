// Atom: the sun, a directional light with a shadow box that follows the player (so a small
// shadow map stays sharp around them).
import { DirectionalLight, Vector3 } from 'three';
import type { RenderConfig } from '@taxibe/shared';

/** Offset from the followed point to the light, from the sun's elevation and azimuth. */
export function sunOffset(sun: RenderConfig['sun']): Vector3 {
  const elevation = (sun.elevationDegrees * Math.PI) / 180;
  const azimuth = (sun.azimuthDegrees * Math.PI) / 180;
  return new Vector3(
    Math.cos(elevation) * Math.sin(azimuth),
    Math.sin(elevation),
    Math.cos(elevation) * Math.cos(azimuth),
  ).multiplyScalar(sun.distance);
}

export function createSun(cfg: RenderConfig): DirectionalLight {
  const light = new DirectionalLight(cfg.sun.color, cfg.sun.intensity);
  light.position.copy(sunOffset(cfg.sun));
  light.castShadow = cfg.shadows.enabled;
  const shadow = light.shadow;
  shadow.mapSize.set(cfg.shadows.mapSize, cfg.shadows.mapSize);
  shadow.bias = cfg.shadows.bias;
  shadow.normalBias = cfg.shadows.normalBias;
  const range = cfg.shadows.range;
  Object.assign(shadow.camera, { left: -range, right: range, top: range, bottom: -range });
  shadow.camera.near = 1;
  shadow.camera.far = cfg.sun.distance * 2;
  shadow.camera.updateProjectionMatrix();
  return light;
}
