// Atom: a PBR slot look (lit like the rest of the world).
import { Color, MeshPhysicalMaterial, type Side } from 'three';
import type { PbrLook } from '@taxibe/shared';

export function createPbrMaterial(look: PbrLook, side: Side): MeshPhysicalMaterial {
  const opacity = look.opacity ?? 1;
  return new MeshPhysicalMaterial({
    color: new Color(look.color),
    metalness: look.metalness,
    roughness: look.roughness,
    clearcoat: look.clearcoat ?? 0,
    emissive: new Color(look.emissive ?? '#000000'),
    emissiveIntensity: look.emissiveIntensity ?? 1,
    transparent: opacity < 1,
    opacity,
    side,
  });
}
