# Skills (M17, shared part)

The Training Center skills: 72 skills (24 driver, 24 receveur, 24 cooperative), three levels each, family paths (prerequisites), the active loadout and the capped totals. Design notes 1.22.

## Inputs and outputs

- **Data:** `shared/data/skills/<role>.json` (`driver`, `receveur`, `cooperative`): per skill its id, family, tier, price (whole ariary), prerequisites and effects (`stat` and its value at levels 1–3). Checked by `checkSkillsData`: role matches the file, unique ids, known prerequisites of the same role, no cycles.
- **Text:** `shared/i18n/skills/`: `list.<id>.name|effect|challenge`, `roles`, `families`, `tiers`, `levels`, and `stats.<stat>` with a `{value}` placeholder.
- **Config:** `shared/config/client/skills.json`: `storageKey`, `slots` per role, `caps` per stat.
- **Stats:** `stats.ts` lists what skills may change and the unit of each (percent and seconds add up, tiers take the best).
- **Rules (`rules.ts`, pure):** `skillCatalog`, `createSkillProfile`, `trainSkill` (prerequisites at level 1, max level 3), `equipSkill` / `unequipSkill` (trained only, slots per role), `restoreSkillProfile` (untrusted input), `skillTotals` (equipped only, capped), `skillsView` (what the Training Center shows).
- **Events:** `skillsViewRequested`, `skillsChanged`, `skillTrainRequested` (test button), `skillEquipRequested`.

## Test

`corepack pnpm test shared/src/skills` (rules, data checks, text in both languages). `corepack pnpm validate` checks the data and config.

## Adding a skill

Add it to the role's data file, give it text in `fr.json` and `mg.json` under `list.<id>`, then run `corepack pnpm validate` and the tests. A new kind of effect needs a stat in `stats.ts`, a cap in `skills.json` and a `stats.<stat>` text.
