// Reads and checks models.json, the list of models the asset pipeline optimizes.

export interface ModelEntry {
  /** Source file, relative to the repo root (under assets/). */
  readonly source: string;
  /** Optimized file the client downloads, relative to the repo root (under client/public/). */
  readonly output: string;
  /** Longest texture side after resizing. Unit: pixels. */
  readonly maxTextureSize: number;
}

export function parseModelList(json: unknown): ModelEntry[] {
  const models = (json as { models?: unknown } | null)?.models;
  if (!Array.isArray(models)) throw new Error('models.json: "models" must be an array');
  return models.map((entry: Partial<ModelEntry> | null, index) => {
    const where = `models.json, entry ${index}`;
    if (typeof entry?.source !== 'string' || !entry.source.startsWith('assets/')) {
      throw new Error(`${where}: "source" must be a path under assets/`);
    }
    if (typeof entry.output !== 'string' || !entry.output.startsWith('client/public/')) {
      throw new Error(`${where}: "output" must be a path under client/public/`);
    }
    const size = entry.maxTextureSize;
    if (typeof size !== 'number' || !Number.isInteger(size) || size < 64 || size > 4096) {
      throw new Error(`${where}: "maxTextureSize" must be a whole number from 64 to 4096`);
    }
    return { source: entry.source, output: entry.output, maxTextureSize: size };
  });
}
