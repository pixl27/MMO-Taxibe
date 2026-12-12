# Rendering (M3)

Draws the game: Three.js renderer (WebGPU, with WebGL 2 as fallback), one scene, one camera, sky color, fog, ambient light and a sun whose shadow box follows the player. Also teaches Core's asset loader to read `.glb` models (meshopt-compressed, WebP textures).

## Inputs and outputs

- **In:** `shared/config/client/render.json` (pixel ratio cap, antialias, colors, fog, sun, shadows), the game root element.
- **Out:** `renderWorld()` in `index.ts`: `scene`, `camera`, `canvas`, `onBeforeRender(hook)` (runs just before each frame is drawn, so modules place things without a frame of lag) `setView(view)` (draws another scene, e.g. the garage, instead of the world; `undefined` goes back) and `setFocus(point)` (centers the sun and shadows). Modules that use it declare `dependsOn: ['render']`.

## Structure (Atomic Design)

| Level | Files |
|---|---|
| atoms | `renderer.ts`, `sun.ts`, `ambient.ts`, `gltf-format.ts` |
| molecules | `environment.ts` (sky + fog + lights) |
| organisms | `render-world.ts` (scene, camera, renderer, resize, hooks) |

## Test

```
corepack pnpm --filter @taxibe/client test     # sun position
corepack pnpm dev:client                       # then open the printed URL
```

The browser console logs the backend in use (`Renderer backend: WebGPU` or `WebGL 2`). No sandbox page yet: the game page is the test scene.
