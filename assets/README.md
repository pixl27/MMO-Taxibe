# Source assets (M26)

Source models, textures and Blender files. The game never downloads these directly: `pnpm assets` (tools/assets) optimizes them into `client/public/`.

| File | What it is | Origin |
|---|---|---|
| `models/driving/test-track.glb` | Simple road level: terrain and road on hills, no city | Godot driving prototype (`Driving/level.glb`), made by NyAvoKevin |
| `models/driving/van-body.glb` | Minibus body (faces +Z, ground at y = 0), materials named after livery slots (two paint zones: `paint`, `paint2`) | Godot prototype (`sprinter_body.glb`), made by NyAvoKevin; re-exported from NyAvoKevin's `van-body.blend` with `tools/assets/blender/export-vehicle.py` (the .blend stays outside git: it packs ToonShader matcap images whose license is not confirmed) |
| `models/driving/van-wheel.glb` | One left-side wheel, axle along X | Godot prototype (`sprinter_wheel.glb`), made by NyAvoKevin |

Outside sources inside these files (textures) are listed in `docs/credits.md`. Vehicles must stay brand-free (design-notes 1.13): no logos or names on the models.
