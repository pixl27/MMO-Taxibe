// Validates all shared data: config files and module data files against their schemas,
// translations against the supported languages. Used by `pnpm validate` (CI) and available to tools.
import { configId } from '../config-reader.ts';
import { i18nConfig, type I18nConfig } from '../config.ts';
import { validateTranslations } from '../i18n.ts';
import { discoverConfigSchemas, readConfigFiles, validateConfig } from './config-files.ts';
import { validateAllData } from './data-files.ts';
import { sharedPaths } from './paths.ts';
import { readTranslationFiles } from './translation-files.ts';

export interface DataValidationReport {
  readonly problems: string[];
  readonly configDomains: number;
  readonly translationFiles: number;
  readonly dataFiles: number;
}

export async function validateSharedData(
  dirs: { src?: string; config?: string; i18n?: string; data?: string } = {},
): Promise<DataValidationReport> {
  const schemas = await discoverConfigSchemas(dirs.src ?? sharedPaths.src);
  const configRead = await readConfigFiles(dirs.config ?? sharedPaths.config);
  const config = validateConfig(schemas, configRead.files);
  const translations = await readTranslationFiles(dirs.i18n ?? sharedPaths.i18n);
  const data = await validateAllData({
    src: dirs.src ?? sharedPaths.src,
    data: dirs.data ?? sharedPaths.data,
  });

  const problems = [
    ...configRead.problems,
    ...config.problems,
    ...translations.problems,
    ...data.problems,
  ];
  const languages = config.values.get(configId(i18nConfig.side, i18nConfig.domain)) as
    I18nConfig | undefined;
  if (languages) {
    problems.push(...validateTranslations(translations.files, languages.languages));
  } else {
    problems.push('translations not checked: the i18n config is missing or invalid');
  }
  return {
    problems,
    configDomains: config.values.size,
    translationFiles: translations.files.length,
    dataFiles: data.files,
  };
}
