// Rendering (M3): creates the renderer, scene, camera and lighting, registers glTF models with
// the asset loader, and draws one frame per browser frame.
import { renderConfig } from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { createGltfParser } from './atoms/gltf-format.ts';
import { setRenderWorld } from './index.ts';
import { createRenderWorld, type RenderWorld } from './organisms/render-world.ts';
import './render.css';

let world: RenderWorld | undefined;

export default defineClientModule({
  id: 'render',
  async init(context) {
    context.root.classList.add('game-root');
    context.assets.registerFormat('glb', createGltfParser());
    world = await createRenderWorld(context.root, context.config.get(renderConfig));
    setRenderWorld(world);
    const backend = (world.renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend;
    context.logger.info(`Renderer backend: ${backend ? 'WebGPU' : 'WebGL 2'}`);
  },
  frame(frameSeconds, alpha) {
    world?.render(frameSeconds, alpha);
  },
  dispose() {
    world?.dispose();
    setRenderWorld(undefined);
    world = undefined;
  },
});
