# Skills (M17, client part)

Keeps the player's skill profile behind the Training Center (`client/src/ui/organisms/training-center.ts`). The rules and data are shared (`shared/src/skills/`). Design notes 1.22.

## Inputs and outputs

- **In:** `skillsViewRequested` (the Training Center opened), `skillTrainRequested` (test button: one level, prerequisites at level 1, max 3), `skillEquipRequested` (equip or unequip), skills from `shared/data/skills/` (bundled at build time), `shared/config/client/skills.json`.
- **Out:** `skillsChanged` (cards, loadout and capped totals); the profile in localStorage (`storageKey`), checked again when loaded.
- **Shortcut:** training is a free test button (no price, challenge or XP) and the profile lives in the browser. Fuel, tyre, brake, wear and heat savings lower the vehicle's wear offline (upkeep reads the totals); the others change nothing yet. They move to the server with accounts (rule 16).

## Structure

| Level | Files |
| --- | --- |
| atoms | `skill-data.ts` (skills bundled from `shared/data/skills/`) |
| module | `module.ts` (profile, storage, events) |

## Test

`corepack pnpm dev:client`, play offline, then:

1. Press **K** (or click **Formation** top left): the Training Center opens on the Chauffeur tab, mouse free.
2. The tree reads bottom to top: Conduite défensive at the bottom of the first column, Conduite souple above it. Click Conduite défensive: its card shows on the right.
3. **Test : +1 niveau**: a pip fills, the link to Conduite souple lights up and that node is no longer dimmed. Twice more: three pips, the button greys out.
4. **Équiper**: the node gets a green ring, the count shows `1 / 4`. After four, other **Équiper** buttons grey out.
5. **Équipement actif** tab: the equipped skills per role and the totals (e.g. `−9 % carburant`); stack savings past 12 % to see `(plafond)`.
6. Reload the page: levels and loadout are kept. **Échap** or ✕ closes the window.
