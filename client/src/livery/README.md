# Liveries (M19, client part)

Paints the player's vehicle with the chosen skin (`shared/src/livery/`) and answers the garage screen (UI). Online, it also paints the other players' vans in their skins.

## How it works

- On `vehicleSpawned` it reads the visible vehicle from the driving module (`playerVehicle()`), finds the livery slot of every mesh (material name, or the vehicle's `materialSlots`) and paints it.
- **PBR skins** use `MeshPhysicalMaterial`.
- **Toon skins** use one TSL node material (`atoms/toon-material.ts`, WebGPU and WebGL 2): two tones across the sun direction, ambient, a hard Blinn-Phong highlight, a sky/ground gradient for metal parts and dark edges. It is unlit (no light loop: cheap on phones) and ignores received shadows; it still casts them. Colors skip tone mapping so they stay as authored. All values are uniforms, so every toon slot shares one shader program.
- **Outlines** (`atoms/outline-material.ts`): each painted mesh is drawn a second time, pushed out along its normals, back faces only (like Blender's Solidify outline). One extra draw call per part; `outlines: false` in `livery.json` turns them off for weak phones. The width is converted to the mesh units, since quantized models carry a scale.
- Materials are made once per skin and slot and shared by all parts; switching back to the model look restores the original materials.
- The choice is stored in the browser (`storageKey`), so it survives a reload. Every skin is free for now; ownership moves to the server with the cosmetics store (M18).
- **Online** (`organisms/synced-skins.ts`): the skin on the player's van goes to the server (`livery.skin`) when joining, when picking one and when driving again after riding; the server syncs each driver's skin in the `liveries` state (`server/src/livery/`). Each frame it paints other players' vans (`otherVehicle()` from driving) whose synced skin changed, repaints a van that was rebuilt, and puts back the model look when a driver is gone. It emits `otherSkinApplied` after each repaint (the garage shows a crew's bus).

## Inputs and outputs

- **In:** `vehicleSpawned`, `skinSelectRequested`, `garageChanged`, `roomJoined` (synced `liveries`), `connectionStatusChanged`, `ridingChanged`; `livery.json`; skins in `shared/data/livery/`.
- **Out:** `skinApplied`, `skinsOffered`, `otherSkinApplied`, `messageToServer` `livery.skin`.

## Structure (Atomic Design)

| Level | Files | Job |
|---|---|---|
| atoms | `skin-data.ts`, `pbr-material.ts`, `toon-material.ts`, `outline-material.ts` | Bundled skins, one material each |
| molecules | `skin-materials.ts` | The materials of one skin, made on first use |
| organisms | `vehicle-painter.ts`, `synced-skins.ts` | Puts a skin on a vehicle, adds and removes outlines; skins across the network |

## Test

```
corepack pnpm --filter @taxibe/client exec vitest run src/livery
corepack pnpm dev:client
```

`livery.test.ts` runs the painter on plain meshes (slots, outlines, restore, units), builds every slot of every skin, and checks the synced skins (what is sent, other vans painted once per change, rebuilt vans, unknown skins). Online: play a driver in one tab and a receveur of that bus in another, repaint at the garage; the receveur sees the new paint. In the game: stop at the blue garage, press Enter, open the skins section, pick a skin; the van changes at once and keeps the skin after a reload. No separate sandbox page yet.
