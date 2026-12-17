# Audio (M14)

Plays sounds by id through the manifests in `shared/data/audio/` (design-notes 1.12). Each id maps to a procedural recipe with its settings, or to an audio file under `client/public/sounds/`. Replacing a sound = editing its manifest entry.

For now it plays the player's vehicle: diesel engine on-load and off-load loops (pitch follows rpm), an idle loop near idle rpm, turbo whine, tyre squeal, road and wind noise, a startup sound before the engine fades in, a hard-brake sound (stopped when the pedal is let go), the handbrake ratchet, and a thud on hits. **Each vehicle can have its own sounds:** `sounds` in its data (`shared/data/vehicles/<id>.json`) maps each part to a sound id; parts it doesn't name use `audio.json`. Recorded files go in `client/public/sounds/vehicles/<id>/` (mono Ogg, levels evened, see the van's). Port of the Godot `car_audio.gd`. Loops are generated once at start-up; while driving only volume and pitch change, which costs almost nothing.

## Inputs and outputs

- **In:** `vehicleSpawned`, `vehicleTelemetry` (incl. brake pedal and handbrake), `vehicleImpact` events, `playerVehicle()` (the vehicle's own sounds); `shared/config/client/audio.json` (volumes, pitch curves, sample rate, which sound id plays which part); manifests.
- **Out:** sound. Browsers keep audio off until the first click, tap or key press.

## Structure (Atomic Design)

| Level | Files |
|---|---|
| atoms | `recipes.ts` (diesel, tones, squeal, rumble, thud), `audio-context.ts`, `manifests.ts` |
| molecules | `sound-bank.ts` (id to buffer), `voice.ts` (playing sound with volume and pitch), `vehicle-mix.ts` (vehicle state to volumes and pitches, pure) |
| organisms | `vehicle-audio.ts` |

## Test

```
corepack pnpm --filter @taxibe/client test     # recipes are deterministic and in range; mix curves
```

In the game, click once, then: idle rumble at rest, engine pitch rises with speed and drops at each gear change, squeal on handbrake turns, thud when hitting the rail. No sound board sandbox yet (roadmap M14).
