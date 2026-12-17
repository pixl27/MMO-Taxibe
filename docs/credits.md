# Credits and licenses

Every outside asset, dataset and library used by the game or its tools, with its source and license. Add an entry **before** shipping anything that uses a new source (development rule 22 in `CLAUDE.md`).

## Map and geographic data

| Data | Source | License | Required attribution / obligations | Used in |
|---|---|---|---|---|
| _(none yet)_ | | | | |

Planned sources (add them above once used): OpenStreetMap (ODbL: attribution "© OpenStreetMap contributors" + share-alike on the data), Google Open Buildings and Open Buildings 2.5D Temporal, Copernicus DEM. Check each license before use.

## 3D models, textures, sounds

| Asset | Source / author | License | Attribution | Used in |
|---|---|---|---|---|
| Test track level model (terrain, road) | NyAvoKevin (own work, Godot prototype) | Project-owned | None | `assets/models/driving/test-track.glb` |
| Minibus body and wheel models | NyAvoKevin (own work, Godot prototype; body re-exported from NyAvoKevin's `van-body.blend` with two paint zones) | Project-owned | None | `assets/models/driving/van-*.glb` |
| Texture `Road001` (inside the test track) | ambientCG (to confirm) | CC0 (to confirm) | None | `test-track.glb` |
| Textures `floor_tiles_09`, `brick_floor_003`, `white_plaster_02` (inside the test track) | Poly Haven (to confirm) | CC0 (to confirm) | None | `test-track.glb` |
| Texture `TX_Grass` (inside the test track) | Unknown: to confirm before release | To confirm | To confirm | `test-track.glb` |
| Engine, turbo, tyre, road and impact sounds | Generated in code (`client/src/audio/atoms/recipes.ts`) | Project-owned | None | `shared/data/audio/vehicle.json` |
| Van sounds: engine on and off load, idle, startup, turbo, brake, handbrake, tyre squeal, road | Generated with ElevenLabs Sound Effects by NyAvoKevin (2026-12-17) | ElevenLabs terms: commercial use needs a paid plan at the time of generation (to confirm before release) | To confirm | `client/public/sounds/vehicles/van/`, `shared/data/audio/van.json` |

## References (formulas and methods)

| Reference | License | Used for |
|---|---|---|
| Vehicle Fundamentals, Prototype Everything (https://vehicle-fundamentals.prototypeeverything.com) | Code snippets MIT-0 (credit welcome, not required); only formulas used, no code copied | Suspension rest sink and damping ratio, anti-roll bar, grip-limited turn rate (`shared/src/vehicles/suspension.ts`, `assists.ts`, `shared/data/vehicles/van.json`) |

| HTML5 Canvas Car Speedometer, Vladislav Pavlov (https://github.com/vladyspavlov/html5-canvas-speedometer) | MIT (Copyright (c) 2020 Vladislav Pavlov): keep the copyright notice with substantial portions | Look and drawing method of the gauge cluster (dials, ticks, red zone, needle on a hub), rewritten in TypeScript; its icon sprite, fuel gauge and turn signals are not used | `client/src/ui/atoms/gauge.ts`, `client/src/ui/organisms/dashboard.ts` |

| ToonShader V4.1 (Blender node group used in `van-body.blend`) | Author and license to confirm | Only its recipe and the material values set in the .blend were rebuilt as game code and data; no file, node group or image (matcaps) of the pack is shipped | Toon skins (`client/src/livery/atoms/toon-material.ts`, `shared/data/livery/toon-*.json`) |

## Code libraries

Libraries are listed in each package's `package.json`. Record here only those whose license needs attribution or has conditions beyond MIT/BSD/Apache.

| Library | License | Obligation |
|---|---|---|
| `@dimforge/rapier3d-compat` (client) | Apache-2.0 | Keep the license and NOTICE text if redistributed |
| `sharp` (asset tool only, not shipped) | Apache-2.0; its prebuilt binaries include libvips (LGPL-3.0) | None for the game: only used on developer machines |
