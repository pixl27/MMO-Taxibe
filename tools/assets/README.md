# Asset pipeline (M24)

Turns the source models in `assets/` into the small files the client downloads (`client/public/`). For each entry of `models.json`: prune and deduplicate, weld vertices, resize textures to `maxTextureSize` and convert them to WebP, compress meshes with meshopt.

```
corepack pnpm assets
```

Prints the size before and after each model. First run: test track 5.75 → 1.52 MB, van body 6.58 → 0.76 MB, wheel 0.39 → 0.05 MB.

- Outputs are generated: never edit files in `client/public/models/` by hand; change the source or `models.json` and rerun.
- WebP saves download size but not GPU memory. KTX2 (design-notes 7.7) needs the KTX-Software `toktx` binary; switch once it is part of the toolchain.
- Budget checks (triangles, sizes, failing the build) are not done yet (roadmap M24).

Dependencies (dev only, never shipped to players): `@gltf-transform/*` (MIT), `meshoptimizer` (MIT), `sharp` (Apache-2.0, prebuilt native binaries).

Tests: `corepack pnpm --filter @taxibe/tool-assets test` (checks of `models.json`).
