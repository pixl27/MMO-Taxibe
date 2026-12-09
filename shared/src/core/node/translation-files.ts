// Reading translation files from disk (server and tools only).
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { TranslationFile } from '../i18n.ts';
import { sharedPaths } from './paths.ts';

/** Reads every shared/i18n/<module>/<language>.json. Unparsable JSON becomes a problem. */
export async function readTranslationFiles(
  i18nDir = sharedPaths.i18n,
): Promise<{ files: TranslationFile[]; problems: string[] }> {
  const files: TranslationFile[] = [];
  const problems: string[] = [];
  if (!existsSync(i18nDir)) return { files, problems };
  const modules = (await readdir(i18nDir, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  for (const module of modules) {
    const dir = path.join(i18nDir, module);
    for (const name of (await readdir(dir)).filter((n) => n.endsWith('.json')).sort()) {
      try {
        const messages: unknown = JSON.parse(await readFile(path.join(dir, name), 'utf8'));
        files.push({ module, language: path.basename(name, '.json'), messages });
      } catch (error) {
        problems.push(`i18n/${module}/${name}: not valid JSON (${(error as Error).message})`);
      }
    }
  }
  return { files, problems };
}
