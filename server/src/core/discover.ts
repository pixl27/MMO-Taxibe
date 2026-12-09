// Finds every server/src/<module>/module.ts (no central list of modules).
import { existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ServerModule } from './server-module.ts';

const MODULE_FILE = 'module.ts';
export const serverSrcDir = path.resolve(import.meta.dirname, '..');

export async function discoverServerModules(srcDir = serverSrcDir): Promise<ServerModule[]> {
  const modules: ServerModule[] = [];
  const folders = (await readdir(srcDir, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  for (const folder of folders) {
    const file = path.join(srcDir, folder, MODULE_FILE);
    if (!existsSync(file)) continue;
    const loaded = (await import(pathToFileURL(file).href)) as { default?: ServerModule };
    if (!loaded.default || typeof loaded.default.id !== 'string') {
      throw new TypeError(`${folder}/${MODULE_FILE} must export default defineServerModule({...})`);
    }
    modules.push(loaded.default);
  }
  return modules;
}
