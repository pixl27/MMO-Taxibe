# Asset pipeline (M24)

Turns the source models in `assets/` into the small files the client downloads (`client/public/`). For each entry of `models.json`: prune and deduplicate, weld vertices, resize textures to `maxTextureSize` and convert them to WebP, compress meshes with meshopt.

```
corepack pnpm assets
```

Prints the size before and after each model. First run: test track 5.75 → 1.52 MB, van body 6.58 → 0.76 MB, wheel 0.39 → 0.05 MB.

- Outputs are generated: never edit files in `client/public/models/` by hand; change the source or `models.json` and rerun.
- WebP saves download size but not GPU memory. KTX2 (design-notes 7.7) needs the KTX-Software `toktx` binary; switch once it is part of the toolchain.
- Budget checks (triangles, sizes, failing the build) are not done yet (roadmap M24).

## Exporting a vehicle from Blender

`blender/export-vehicle.py` turns a vehicle in a .blend into a source model with its materials renamed to livery slots (`shared/src/livery/`), shader nodes replaced by a plain color, modifiers (e.g. a Solidify outline) dropped and no UVs (skins need none). The van body:

```
blender -b van-body.blend --python tools/assets/blender/export-vehicle.py -- SprinterBody "$PWD/assets/models/driving/van-body.glb" \
  TOON_Black=trim TOON_Taillight=taillight TOON_Glass=glass TOON_Yellow=paint TOON_Chrome=chrome \
  TOON_Headlight=headlight TOON_Indicator=indicator TOON_Interior=interior TOON_DarkMetal=metal \
  TOON_Green=paint2 --drop ToonOutline
corepack pnpm assets
```

Van body after the re-export: 4.97 → 0.97 MB (was 0.76 MB: Blender splits more vertices at hard edges).

Dependencies (dev only, never shipped to players): `@gltf-transform/*` (MIT), `meshoptimizer` (MIT), `sharp` (Apache-2.0, prebuilt native binaries).

Tests: `corepack pnpm --filter @taxibe/tool-assets test` (checks of `models.json`).
