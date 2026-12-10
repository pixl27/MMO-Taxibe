// Atom: a toon slot look, the ToonShader4 recipe of van-body.blend rebuilt in TSL (runs on
// WebGPU and WebGL 2). Unlit: the color comes from the sun direction only, so it costs less than
// PBR on a phone (no light loop) but does not receive shadows from buildings.
//   two tones: shade → color across the light threshold, plus ambient
//   metal look ("matcap"): blend toward a sky and ground gradient seen in view space
//   hard highlight: Blinn-Phong spot cut at a threshold
//   edges: surfaces seen edge-on darken toward the edge color
// Every value is a uniform, so all toon slots share one shader program.
import { Color, Vector3, type Side } from 'three';
import {
  abs,
  cameraPosition,
  dot,
  max,
  mix,
  normalView,
  normalWorld,
  normalize,
  positionWorld,
  pow,
  select,
  smoothstep,
  step,
  uniform,
} from 'three/tsl';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import type { LiveryConfig, ToonLook, ToonSkin } from '@taxibe/shared';

/** Smallest light step width, so a hard step (softness 0) still has two different edges. */
const MIN_SOFTNESS = 1e-3;

/** Highlight sharpness from its size: 1 / size², a Blinn-Phong exponent. */
export const shininess = (specularSize: number): number => 1 / (specularSize * specularSize);

/** An sRGB "#rrggbb" color as a vec3 uniform in the linear working space. */
function rgb(hex: string) {
  const color = new Color(hex);
  return uniform(new Vector3(color.r, color.g, color.b));
}

export function createToonMaterial(
  look: ToonLook,
  skin: ToonSkin,
  sunDirection: Vector3,
  cfg: LiveryConfig['toon'],
  side: Side,
): MeshBasicNodeMaterial {
  const lit = rgb(look.color);
  const shade = rgb(look.shade);
  const ambient = rgb(look.ambient);
  const specular = uniform(look.specular);
  const specularColor = rgb(look.specularColor);
  const exponent = uniform(shininess(look.specularSize));
  const matcap = uniform(look.matcap);
  const sun = uniform(sunDirection.clone().normalize());
  const softness = Math.max(skin.light.softness, MIN_SOFTNESS);
  const lightFrom = uniform(skin.light.threshold - softness);
  const lightTo = uniform(skin.light.threshold + softness);
  const edgeBias = uniform(skin.edge.bias);
  const edgeFrom = uniform(skin.edge.start);
  const edgeTo = uniform(skin.edge.end);
  const edgeColor = rgb(skin.edge.color);
  const cutoff = uniform(cfg.highlightCutoff);
  const [skyBase, skyGain] = cfg.matcapSky;
  const [groundBase, groundGain] = cfg.matcapGround;

  const n = normalize(normalWorld);
  const view = normalize(cameraPosition.sub(positionWorld));
  const light = smoothstep(lightFrom, lightTo, dot(n, sun));
  const base = mix(shade, lit, light).add(ambient);

  const up = normalView.y;
  const gradient = select(
    up.greaterThan(0),
    up.mul(skyGain).add(skyBase),
    up.add(1).mul(groundGain).add(groundBase),
  );
  const metal = mix(base, lit.mul(gradient), matcap);

  const half = normalize(sun.add(view));
  const spot = step(cutoff, pow(max(dot(n, half), 0), exponent)).mul(light);
  const shaded = metal.add(specularColor.mul(spot).mul(specular));

  const edgeOn = pow(abs(dot(n, view)).oneMinus(), edgeBias);
  const edge = smoothstep(edgeFrom, edgeTo, edgeOn);

  const material = new MeshBasicNodeMaterial({ side });
  material.colorNode = mix(shaded, edgeColor.add(ambient), edge);
  // The skin colors are final: ACES tone mapping would wash them out
  material.toneMapped = false;
  return material;
}
