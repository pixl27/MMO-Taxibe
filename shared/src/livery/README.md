# Liveries (M19, shared part)

Skins for vehicles: what each part of a vehicle looks like. Any skin fits any vehicle, because skins paint **livery slots**, not model materials.

## Slots

`paint`, `paint2` (second body color: stripe, lower half), `trim`, `glass`, `chrome`, `headlight`, `taillight`, `indicator`, `interior`, `metal`, `rim`, `tire` (`slots.ts`).

A vehicle model fits the system when each of its materials is named after a slot (the van body, exported with `tools/assets/blender/export-vehicle.py`), or when its vehicle data maps its own material names: `materialSlots` in `shared/data/vehicles/<id>.json` (the van wheel maps `SPR_Tire` → `tire` and so on). `slotOfMaterial(name, materialSlots)` decides; a material with no slot keeps its model look.

## Skins (data)

`shared/data/livery/<id>.json`, schema in `data.schema.ts`, checked by `pnpm validate`:

- **`pbr`**: color, metalness, roughness, optional opacity, clearcoat and glow per slot. Lit like the rest of the world. `stock` is the van's original look.
- **`toon`**: cel shading ported from the ToonShader4 node group of `van-body.blend`: per slot a lit color, a shade color, an ambient color, a hard highlight (strength, color, size) and a metal look (`matcap`); per skin the light step (`light`), dark edges where surfaces turn away (`edge`) and an ink outline (`outline`, or null). `toon-yellow-green` holds the exact values of the .blend (converted from Blender's linear colors to sRGB hex); `toon-red-white` reuses the recipe with other paint.

A slot left out of a skin keeps the model material. Adding a skin is adding a JSON file plus its name in `shared/i18n/livery/`.

## Inputs and outputs

- **In:** `shared/config/client/livery.json` (default skin, browser storage key, outlines on or off, toon constants shared by all skins).
- **Synced skins:** `LIVERY_MESSAGES.skin` (`{ id }`, a driver's skin, read with `parseSkinChoice`) and the `liveries` room state (`LiveryState`: `skin`, by the driver's session id). `otherSkinApplied` says another player's van was repainted.
- **Out (events):** `garageDoorChanged` (livery → UI: the bus stopped at the garage door, or left it; the skins come just before with `skinsOffered`), `skinsOffered` (the skins as `SkinSummary`: id, name key, two swatch colors; and the selected one), `skinSelectRequested` (UI → livery), `skinApplied`.

## Test

```
corepack pnpm --filter @taxibe/shared exec vitest run src/livery
corepack pnpm validate
```
