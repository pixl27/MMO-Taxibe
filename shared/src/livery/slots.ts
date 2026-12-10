// Livery slots (M19): the parts of a vehicle a skin paints. A vehicle model names each material
// after a slot (or maps its own names in its data, `materialSlots`), so every skin fits every
// vehicle. Plain list, no Zod: the client imports it.
export const LIVERY_SLOTS = [
  'paint',
  'paint2',
  'trim',
  'glass',
  'chrome',
  'headlight',
  'taillight',
  'indicator',
  'interior',
  'metal',
  'rim',
  'tire',
] as const;

export type LiverySlot = (typeof LIVERY_SLOTS)[number];

const isSlot = (name: string): name is LiverySlot => LIVERY_SLOTS.some((slot) => slot === name);

/**
 * The slot a model material belongs to: the vehicle's own mapping first, then the material
 * name itself when it is a slot name. Undefined: the material keeps its own look.
 */
export function slotOfMaterial(
  materialName: string,
  materialSlots: Readonly<Record<string, LiverySlot>> = {},
): LiverySlot | undefined {
  return materialSlots[materialName] ?? (isSlot(materialName) ? materialName : undefined);
}
