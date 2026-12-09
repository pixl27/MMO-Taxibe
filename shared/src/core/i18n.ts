// Translations (CLAUDE.md rule 21: no player-facing text in code).
//
// Files: shared/i18n/<module>/<language>.json, e.g. shared/i18n/police/mg.json.
// Keys inside a file may be nested; the full key is prefixed with the module:
//   { "bribe": { "offer": "..." } } in police/mg.json  →  "police.bribe.offer"
// Placeholders use braces: "Mila {amount} Ar" with t(key, { amount: 500 }).

export type Catalog = Readonly<Record<string, string>>;
export type TranslationParams = Readonly<Record<string, string | number>>;

export interface TranslationFile {
  readonly module: string;
  readonly language: string;
  readonly messages: unknown;
}

export interface Translator {
  readonly language: string;
  t(key: string, params?: TranslationParams): string;
  has(key: string): boolean;
  setLanguage(language: string): void;
}

const PLACEHOLDER = /\{(\w+)\}/g;

export function placeholdersOf(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER)].map((match) => match[1] as string).sort();
}

/** Flattens a file's nested messages into full keys. Throws on values that aren't strings. */
export function flattenMessages(module: string, messages: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (value: unknown, prefix: string): void => {
    if (typeof value === 'string') {
      out[prefix] = value;
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [key, child] of Object.entries(value)) walk(child, `${prefix}.${key}`);
    } else {
      throw new TypeError(`Translation "${prefix}" must be a string or an object of strings`);
    }
  };
  walk(messages, module);
  return out;
}

/** Merges translation files into one catalog per language. */
export function buildCatalogs(files: readonly TranslationFile[]): Record<string, Catalog> {
  const catalogs: Record<string, Record<string, string>> = {};
  for (const file of files) {
    const catalog = (catalogs[file.language] ??= {});
    Object.assign(catalog, flattenMessages(file.module, file.messages));
  }
  return catalogs;
}

export interface TranslatorOptions {
  catalogs: Readonly<Record<string, Catalog>>;
  language: string;
  fallbackLanguage: string;
  /** Called when a key exists in neither language. Default: nothing. */
  onMissing?: (key: string, language: string) => void;
}

export function createTranslator(options: TranslatorOptions): Translator {
  const { catalogs, fallbackLanguage, onMissing } = options;
  let language = options.language;

  const lookup = (key: string): string | undefined =>
    catalogs[language]?.[key] ?? catalogs[fallbackLanguage]?.[key];

  return {
    get language() {
      return language;
    },
    t(key, params) {
      const text = lookup(key);
      if (text === undefined) {
        onMissing?.(key, language);
        return key;
      }
      if (!params) return text;
      return text.replace(PLACEHOLDER, (whole, name: string) =>
        name in params ? String(params[name]) : whole,
      );
    },
    has(key) {
      return lookup(key) !== undefined;
    },
    setLanguage(next) {
      if (!catalogs[next]) throw new RangeError(`No translations for language "${next}"`);
      language = next;
    },
  };
}

/**
 * Checks translation files against the supported languages. Returns readable problems:
 * missing language files, keys missing in a language, placeholder mismatches, bad values.
 */
export function validateTranslations(
  files: readonly TranslationFile[],
  languages: readonly string[],
): string[] {
  const problems: string[] = [];
  const byModule = new Map<string, Map<string, Record<string, string>>>();
  for (const file of files) {
    if (!languages.includes(file.language)) {
      problems.push(`i18n/${file.module}/${file.language}.json: unsupported language`);
      continue;
    }
    try {
      const flat = flattenMessages(file.module, file.messages);
      if (!byModule.has(file.module)) byModule.set(file.module, new Map());
      byModule.get(file.module)?.set(file.language, flat);
    } catch (error) {
      problems.push(`i18n/${file.module}/${file.language}.json: ${(error as Error).message}`);
    }
  }
  for (const [module, perLanguage] of byModule) {
    for (const language of languages) {
      if (!perLanguage.has(language)) problems.push(`i18n/${module}/${language}.json is missing`);
    }
    const allKeys = new Set([...perLanguage.values()].flatMap((catalog) => Object.keys(catalog)));
    for (const key of [...allKeys].sort()) {
      const present = [...perLanguage].filter(([, catalog]) => key in catalog);
      for (const [language] of perLanguage) {
        if (!(key in (perLanguage.get(language) ?? {}))) {
          problems.push(`"${key}" is missing in i18n/${module}/${language}.json`);
        }
      }
      const shapes = new Set(
        present.map(([, catalog]) => placeholdersOf(catalog[key] ?? '').join(',')),
      );
      if (shapes.size > 1) {
        problems.push(`"${key}" has different {placeholders} across languages in i18n/${module}/`);
      }
    }
  }
  return problems;
}
