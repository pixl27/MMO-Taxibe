// Display names and signboard parts, generated from the mark type registry (design-notes 1.1).
// Code never switches on specific mark keys: everything comes from the registry, and unknown
// mark types (e.g. from newer data) are kept and shown as plain text.
import type { LineFamily, LineVariant, MarkTypeRegistry } from './data.schema.ts';

export interface DisplayPart {
  /** "designation", or the mark type key. */
  readonly type: string;
  readonly text: string;
  /** For choice values that have one, e.g. the Mena/Manga color. */
  readonly displayColor?: string;
  /** False for mark types missing from the registry. */
  readonly known: boolean;
}

/** Returns translated text for a key, or undefined when there is none. */
export type Translate = (key: string) => string | undefined;

/** Translation key of a mark type's label, e.g. "lines.markTypes.color". */
export function markTypeKey(type: string): string {
  return `lines.markTypes.${type}`;
}

/** Translation key of a choice value's label, e.g. "lines.marks.color.mena". */
export function markValueKey(type: string, value: string): string {
  return `lines.marks.${type}.${value}`;
}

/** Designation first, then marks in registry order; unknown mark types last, as plain text. */
export function variantParts(
  family: LineFamily,
  variant: LineVariant,
  registry: MarkTypeRegistry,
  translate: Translate = () => undefined,
): DisplayPart[] {
  const types = new Map(registry.markTypes.map((t) => [t.key, t]));
  const known = variant.marks
    .filter((m) => types.has(m.type))
    .sort((a, b) => (types.get(a.type)?.order ?? 0) - (types.get(b.type)?.order ?? 0));
  const unknown = variant.marks.filter((m) => !types.has(m.type));

  const parts: DisplayPart[] = [{ type: 'designation', text: family.designation, known: true }];
  for (const mark of known) {
    const type = types.get(mark.type);
    if (type?.kind === 'choice') {
      const choice = type.values.find((v) => v.value === mark.value);
      parts.push({
        type: mark.type,
        text: translate(markValueKey(mark.type, mark.value)) ?? mark.value,
        known: true,
        ...(choice?.displayColor ? { displayColor: choice.displayColor } : {}),
      });
    } else {
      parts.push({ type: mark.type, text: mark.value, known: true });
    }
  }
  for (const mark of unknown) parts.push({ type: mark.type, text: mark.value, known: false });
  return parts;
}

/** E.g. "147 D Mena". */
export function variantDisplayName(
  family: LineFamily,
  variant: LineVariant,
  registry: MarkTypeRegistry,
  translate?: Translate,
): string {
  return variantParts(family, variant, registry, translate)
    .map((part) => part.text)
    .join(' ');
}
