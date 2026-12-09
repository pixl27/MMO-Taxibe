import path from 'node:path';

/** Folders of the shared package, resolved from this file's location. */
const root = path.resolve(import.meta.dirname, '../../..');

export const sharedPaths = {
  root,
  src: path.join(root, 'src'),
  config: path.join(root, 'config'),
  i18n: path.join(root, 'i18n'),
  data: path.join(root, 'data'),
} as const;
