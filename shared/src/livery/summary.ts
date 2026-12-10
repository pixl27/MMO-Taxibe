// What the garage shows of a skin: its name and two main colors.
import type { Skin } from './data.schema.ts';
import type { SkinSummary } from './events.ts';

/** Swatch color when a skin leaves the paint to the model. */
const NO_PAINT = '#808080';

export function skinSummary(skin: Skin): SkinSummary {
  const paint = skin.slots.paint?.color ?? NO_PAINT;
  return { id: skin.id, nameKey: skin.nameKey, swatch: [paint, skin.slots.paint2?.color ?? paint] };
}
