# Bus interior editor (M29)

Edits a vehicle type's interior: the walkable floor, the doors, the passenger seats and standing places (with their facing and fill order), where a receveur starts and where the driver sits. It saves `shared/data/vehicle-interiors/<vehicle id>.json`; the format is in `shared/src/vehicles/interior.schema.ts`, and how the game uses it is in design notes 1.20 and 7.11.

## Run

```
corepack pnpm studio
```

Then open http://localhost:5174 and pick a vehicle. A vehicle with no interior yet starts with a square floor and a door.

| Input | Does |
|---|---|
| 1–7 or the Tools buttons | Select / move, Draw floor, Door, Seat, Standing place, Receveur start, Driver seat |
| Left click / drag | Select tool: pick and move. Other tools: place |
| Draw floor | Click points; click the first one or press Enter to close; Esc cancels |
| Right drag, wheel, Shift/middle drag | Turn the view, zoom, pan |
| T / V | Top view / 3D view |
| Q / E | Turn the selection left / right (spots, crew markers, door direction) |
| Delete | Remove the selection (a floor point, a floor, a door, a spot) |
| Ctrl+Z / Ctrl+Y | Undo / redo |
| Ctrl+D | Duplicate the selected spot (offset by `duplicateOffset`) |
| Ctrl+S | Save |

**Spots and fill order:** spots are numbered in the order riders fill them. Seats always fill first, then standing places, each in file order. Use "Fill earlier" and "Fill later" to change it.

**Saving:** saving is blocked while the Problems list is not empty.

- The checks are in `molecules/checks.ts`:
  - the shared shape checks;
  - the floor is in one piece;
  - doors are on the floor's edge;
  - standing places are on the floor;
  - seats are within the receveur's reach (`reachMeters`, from `shared/config/client/receveur.json`);
  - no two spots overlap.
- The dev server validates the file again with the vehicles module's data schema (the same one `pnpm validate` uses), then writes it formatted by Prettier.

## Coordinates

The vehicle's body frame, in meters: +Z forward, +X to the vehicle's left, y up from the ground under the vehicle at rest.

- The top view shows the front at the top and the vehicle's left on the left.
- In Madagascar the passenger door is on the right (-X).
- The model sits at `bodyOffsetY - groundInBody(wheels)`, just as the game draws it.

## Inputs and outputs

- **In:**
  - `shared/data/vehicles/*.json` (ids, body models, ground height);
  - `shared/data/vehicle-interiors/*.json`;
  - `editor.json` (snap steps, decimals, check thresholds, marker sizes and colors);
  - `client/receveur.json` `reachMeters`.
- **Out:** `shared/data/vehicle-interiors/<id>.json`, numbers rounded to `decimals`.

## Structure

| Level | Files |
|---|---|
| atoms | `settings.ts` (editor.json), `geometry.ts` (snap, polygons touching, nearest edge, yaw ↔ direction), `floor-pointer.ts` (mouse → floor point, picking), `label-sprite.ts`, `dom.ts` |
| molecules | `interior-doc.ts` (data, selection, undo, editing operations; pure), `checks.ts` (pure), `scene-markers.ts` (interior → Three.js markers) |
| organisms | `viewport.ts` (renderer, camera, model), `pointer-tools.ts` (mouse tools), `side-panel.ts` |
| templates | `interior-editor.ts` (assembles them around an `InteriorStore`) |
| pages | `interior-editor-page.ts` (the Studio API as the store, real settings) |
| node | `interior-files.ts` (Vite plugin: `GET /api/vehicles`, `GET`/`PUT /api/interiors/<id>`) |

The template takes any `InteriorStore`, so the editor can run with a fake store as a sandbox.

## Test

`corepack pnpm vitest run --project tool-studio` (`interior-editor.test.ts`, on a fixed van interior in `fixtures/` so editing the real van doesn't break it) covers:
- the geometry and the checks (the van passes; broken floors, doors and spots are found);
- the document's operations and undo;
- saving: an unchanged van saves byte-for-byte the same; bad data, unknown vehicles and bad ids are refused.
