// Atom: the Three.js renderer. WebGPU where the browser has it, WebGL 2 otherwise (three picks the
// backend by itself).
import { ACESFilmicToneMapping, PCFShadowMap } from 'three';
import { WebGPURenderer } from 'three/webgpu';
import type { RenderConfig } from '@taxibe/shared';

export async function createRenderer(cfg: RenderConfig): Promise<WebGPURenderer> {
  const renderer = new WebGPURenderer({
    antialias: cfg.antialias,
    powerPreference: 'high-performance',
  });
  await renderer.init();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, cfg.maxPixelRatio));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = cfg.exposure;
  renderer.shadowMap.enabled = cfg.shadows.enabled;
  renderer.shadowMap.type = PCFShadowMap;
  return renderer;
}
