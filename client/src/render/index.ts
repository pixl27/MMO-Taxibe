// Public interface of rendering (M3). Other modules declare `dependsOn: ['render']` and call
// renderWorld() from their init.
import type { RenderWorld } from './organisms/render-world.ts';

export type { BeforeRender, RenderView, RenderWorld } from './organisms/render-world.ts';
export type { GLTF } from './atoms/gltf-format.ts';

let world: RenderWorld | undefined;

/** The running render world. Only valid after the render module's init. */
export function renderWorld(): RenderWorld {
  if (!world) throw new Error('renderWorld() called before the render module started');
  return world;
}

/** Called by the render module only. */
export function setRenderWorld(value: RenderWorld | undefined): void {
  world = value;
}
export { sunOffset } from './atoms/sun.ts';
