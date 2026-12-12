# Liveries (M19, client part)

Paints the player's vehicle with the chosen skin (`shared/src/livery/`) and answers the garage screen (UI).

## How it works

- On `vehicleSpawned` it reads the visible vehicle from the driving module (`playerVehicle()`), finds the livery slot of every mesh (material name, or the vehicle's `materialSlots`) and paints it.
- **PBR skins** use `MeshPhysicalMaterial`.
- **Toon skins** use one TSL node material (`atoms/toon-material.ts`, WebGPU and WebGL 2): two tones across the sun direction, ambient, a hard Blinn-Phong highlight, a sky/ground gradient for metal parts and dark edges. It is unlit (no light loop: cheap on phones) and ignores received shadows; it still casts them. Colors skip tone mapping so they stay as authored. All values are uniforms, so every toon slot shares one shader program.
- **Outlines** (`atoms/outline-material.ts`): each painted mesh is drawn a second time, pushed out along its normals, back faces only (like Blender's Solidify outline). One extra draw call per part; `outlines: false` in `livery.json` turns them off for weak phones. The width is converted to the mesh units, since quantized models carry a scale.
- Materials are made once per skin and slot and shared by all parts; switching back to the model look restores the original materials.
- The choice is stored in the browser (`storageKey`), so it survives a reload. Every skin is free for now; ownership moves to the server with the cosmetics store (M18).

## Structure (Atomic Design)

| Level | Files | Job |
|---|---|---|
| atoms | `skin-data.ts`, `pbr-material.ts`, `toon-material.ts`, `outline-material.ts` | Bundled skins, one material each |
| molecules | `skin-materials.ts` | The materials of one skin, made on first use |
| organisms | `vehicle-painter.ts` | Puts a skin on a vehicle, adds and removes outlines |

## Test

```
corepack pnpm --filter @taxibe/client exec vitest run src/livery
corepack pnpm dev:client
```

`livery.test.ts` runs the painter on plain meshes (slots, outlines, restore, units) and builds every slot of every skin. In the game: stop at the blue garage, press Enter, open the skins section, pick a skin; the van changes at once and keeps the skin after a reload. No separate sandbox page yet.
