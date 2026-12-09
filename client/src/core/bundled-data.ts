// Config and translations bundled into the client at build time.
// Only shared/config/client/ is bundled: server-side values (e.g. bribe odds) never reach the
// phone. Files are validated by `pnpm validate` in CI, so the client doesn't ship Zod.
import {
  buildCatalogs,
  configId,
  createConfigReader,
  createTranslator,
  i18nConfig,
  type ConfigReader,
  type TranslationFile,
  type Translator,
} from '@taxibe/shared';

const configFiles = import.meta.glob<unknown>('../../../shared/config/client/*.json', {
  eager: true,
  import: 'default',
});
const translationFiles = import.meta.glob<unknown>('../../../shared/i18n/*/*.json', {
  eager: true,
  import: 'default',
});

/** "../../../shared/i18n/core/mg.json" → ["core", "mg"] (last folder and file name). */
function lastSegments(filePath: string): [string, string] {
  const parts = filePath.replace(/\.json$/, '').split('/');
  return [parts.at(-2) ?? '', parts.at(-1) ?? ''];
}

export function bundledConfig(): ConfigReader {
  const values = new Map<string, unknown>();
  for (const [file, value] of Object.entries(configFiles)) {
    values.set(configId('client', lastSegments(file)[1]), value);
  }
  return createConfigReader(values);
}

export function bundledTranslator(
  config: ConfigReader,
  onMissing?: (key: string, language: string) => void,
): Translator {
  const files: TranslationFile[] = Object.entries(translationFiles).map(([file, messages]) => {
    const [module, language] = lastSegments(file);
    return { module, language, messages };
  });
  const { defaultLanguage, fallbackLanguage } = config.get(i18nConfig);
  return createTranslator({
    catalogs: buildCatalogs(files),
    language: defaultLanguage,
    fallbackLanguage,
    ...(onMissing ? { onMissing } : {}),
  });
}
