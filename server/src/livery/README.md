# Liveries (M19, server part)

Syncs the skin each driver's vehicle wears, so every player sees each bus in its skin (the receveur sees their bus as the driver painted it).

`world-feature.ts` handles `livery.skin` messages (`{ id }`): the payload is checked (`parseSkinChoice`), the skin must exist in `shared/data/livery/`, and the sender must drive a vehicle of their own (rule 16). The skin goes in the `liveries` room state (`LiveryState`, by session id). A player who becomes a rider or leaves is removed.

Skins are free for now and the choice comes from the player's browser; owning them moves to the server with the cosmetics store (M18).

## Inputs and outputs

- **In:** `livery.skin` messages, skin data `shared/data/livery/`.
- **Out:** the `liveries` room state.

## Test

`corepack pnpm exec vitest run server/src/livery` from the repo root. In the game: a driver in one tab, a receveur of that bus in another; repaint at the garage and look at the bus from the receveur's outside view.
