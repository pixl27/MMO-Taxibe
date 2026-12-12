// Organism: everything needed to draw a frame. One scene, one camera, the renderer, the
// environment, and hooks so other modules update the scene right before it is drawn.
import { PerspectiveCamera, Scene, type Vector3 } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { RenderConfig } from '@taxibe/shared';
import { createRenderer } from '../atoms/renderer.ts';
import { createEnvironment } from '../molecules/environment.ts';

export type BeforeRender = (frameSeconds: number, alpha: number) => void;

/** Another place drawn instead of the world (e.g. the inside of the garage). */
export interface RenderView {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  /** Every frame just before drawing. */
  update(frameSeconds: number): void;
}

export interface RenderWorld {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  readonly renderer: WebGPURenderer;
  /** The canvas, for input listeners (pointer lock, touch look). */
  readonly canvas: HTMLCanvasElement;
  /** Runs `hook` every frame just before drawing. Returns a function that removes it. */
  onBeforeRender(hook: BeforeRender): () => void;
  /**
   * Draws `view` instead of the world until called with undefined. The world's hooks keep
   * running, so the game goes on behind it.
   */
  setView(view: RenderView | undefined): void;
  /** Keeps lighting and shadows centred on this point (usually the player). */
  setFocus(point: Vector3): void;
  render(frameSeconds: number, alpha: number): void;
  dispose(): void;
}

export async function createRenderWorld(
  container: HTMLElement,
  cfg: RenderConfig,
): Promise<RenderWorld> {
  const renderer = await createRenderer(cfg);
  const scene = new Scene();
  const camera = new PerspectiveCamera();
  const environment = createEnvironment(scene, cfg);
  const hooks = new Set<BeforeRender>();
  const canvas = renderer.domElement;
  canvas.classList.add('render-canvas');
  container.prepend(canvas);

  let view: RenderView | undefined;
  const resize = (): void => {
    const { clientWidth: width, clientHeight: height } = container;
    renderer.setSize(width, height, false);
    for (const target of view ? [camera, view.camera] : [camera]) {
      target.aspect = width / Math.max(height, 1);
      target.updateProjectionMatrix();
    }
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  return {
    scene,
    camera,
    renderer,
    canvas,
    onBeforeRender(hook) {
      hooks.add(hook);
      return () => hooks.delete(hook);
    },
    setView(next) {
      view = next;
      resize();
    },
    setFocus: (point) => environment.follow(point),
    render(frameSeconds, alpha) {
      for (const hook of hooks) hook(frameSeconds, alpha);
      view?.update(frameSeconds);
      renderer.render(view?.scene ?? scene, view?.camera ?? camera);
    },
    dispose() {
      observer.disconnect();
      renderer.dispose();
      canvas.remove();
    },
  };
}
