// What every driving page gets to open its level: config, asset loader, events and the renderer.
import type { ConfigReader, EventBus } from '@taxibe/shared';
import type { AssetLoader } from '../../core/index.ts';
import type { RenderWorld } from '../../render/index.ts';
import type { DrivingScene } from '../templates/driving-scene.ts';

export interface PageContext {
  readonly config: ConfigReader;
  readonly assets: AssetLoader;
  readonly events: EventBus;
  readonly render: RenderWorld;
}

export type OpenPage = (context: PageContext) => Promise<DrivingScene>;
