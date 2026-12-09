// Public interface of Core's client part (M2). Feature modules import from here:
//   import { defineClientModule } from '../core/index.ts';
export { startClient, type RunningClient, type StartClientOptions } from './app.ts';
export {
  AssetLoadError,
  createAssetLoader,
  type AssetLoader,
  type AssetParser,
  type AssetProgress,
} from './assets.ts';
export {
  createFixedStepLoop,
  runLoop,
  type FixedStepLoop,
  type FixedStepLoopOptions,
  type FrameScheduler,
} from './loop.ts';
export { defineClientModule, type ClientContext, type ClientModule } from './client-module.ts';
