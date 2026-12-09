import { describe, expect, it, vi } from 'vitest';
import {
  buildCatalogs,
  createTranslator,
  flattenMessages,
  placeholdersOf,
  validateTranslations,
} from './i18n.ts';

const files = [
  {
    module: 'police',
    language: 'mg',
    messages: { fine: 'Sazy {amount} Ar', bribe: { offer: 'Kolikoly' } },
  },
  {
    module: 'police',
    language: 'fr',
    messages: { fine: 'Amende {amount} Ar', bribe: { offer: 'Pot-de-vin' }, onlyFr: 'x' },
  },
];

describe('flattenMessages', () => {
  it('prefixes keys with the module and flattens nesting', () => {
    expect(flattenMessages('police', { a: { b: 'x' }, c: 'y' })).toEqual({
      'police.a.b': 'x',
      'police.c': 'y',
    });
  });

  it('rejects non-string values', () => {
    expect(() => flattenMessages('m', { n: 3 })).toThrow(TypeError);
  });
});

describe('translator', () => {
  const catalogs = buildCatalogs(files);

  it('translates with placeholders', () => {
    const t = createTranslator({ catalogs, language: 'mg', fallbackLanguage: 'fr' });
    expect(t.t('police.fine', { amount: 500 })).toBe('Sazy 500 Ar');
    expect(t.t('police.bribe.offer')).toBe('Kolikoly');
  });

  it('falls back to the fallback language, then to the key', () => {
    const onMissing = vi.fn();
    const t = createTranslator({ catalogs, language: 'mg', fallbackLanguage: 'fr', onMissing });
    expect(t.t('police.onlyFr')).toBe('x');
    expect(t.t('police.nothing')).toBe('police.nothing');
    expect(onMissing).toHaveBeenCalledWith('police.nothing', 'mg');
  });

  it('switches language', () => {
    const t = createTranslator({ catalogs, language: 'mg', fallbackLanguage: 'fr' });
    t.setLanguage('fr');
    expect(t.language).toBe('fr');
    expect(t.t('police.bribe.offer')).toBe('Pot-de-vin');
    expect(() => t.setLanguage('de')).toThrow(RangeError);
  });

  it('leaves unknown placeholders visible', () => {
    const t = createTranslator({ catalogs, language: 'mg', fallbackLanguage: 'fr' });
    expect(t.t('police.fine')).toBe('Sazy {amount} Ar');
  });
});

describe('validateTranslations', () => {
  it('finds keys missing in a language', () => {
    const problems = validateTranslations(files, ['mg', 'fr']);
    expect(problems).toEqual(['"police.onlyFr" is missing in i18n/police/mg.json']);
  });

  it('finds missing language files and unsupported languages', () => {
    const problems = validateTranslations(
      [
        { module: 'core', language: 'mg', messages: { a: 'x' } },
        { module: 'core', language: 'de', messages: {} },
      ],
      ['mg', 'fr'],
    );
    expect(problems).toContain('i18n/core/de.json: unsupported language');
    expect(problems).toContain('i18n/core/fr.json is missing');
  });

  it('finds placeholder mismatches', () => {
    const problems = validateTranslations(
      [
        { module: 'm', language: 'mg', messages: { a: '{x}' } },
        { module: 'm', language: 'fr', messages: { a: '{y}' } },
      ],
      ['mg', 'fr'],
    );
    expect(problems.join()).toContain('different {placeholders}');
  });

  it('reads placeholders in order-independent form', () => {
    expect(placeholdersOf('{b} and {a}')).toEqual(['a', 'b']);
  });
});
