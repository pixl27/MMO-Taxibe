// Generic asset loader: downloads each URL once (cached, shared between callers) and reports
// progress. Formats are pluggable: Core handles JSON and raw binary; other modules register
// their own (e.g. Rendering registers glTF and KTX2 textures).

export type AssetParser = (response: Response) => Promise<unknown>;

export interface AssetProgress {
  readonly loaded: number;
  readonly total: number;
}

export interface AssetLoader {
  /** Registers a parser for a file extension (without the dot), e.g. "glb". */
  registerFormat(extension: string, parser: AssetParser): void;
  load<T>(url: string): Promise<T>;
  onProgress(listener: (progress: AssetProgress) => void): () => void;
}

export class AssetLoadError extends Error {
  constructor(url: string, reason: string) {
    super(`Could not load asset "${url}": ${reason}`);
    this.name = 'AssetLoadError';
  }
}

function extensionOf(url: string): string {
  const pathOnly = url.split(/[?#]/)[0] ?? url;
  const dot = pathOnly.lastIndexOf('.');
  return dot === -1 ? '' : pathOnly.slice(dot + 1).toLowerCase();
}

export function createAssetLoader(
  fetchFn: typeof fetch = (...args) => fetch(...args),
): AssetLoader {
  const parsers = new Map<string, AssetParser>([
    ['json', (response) => response.json()],
    ['bin', (response) => response.arrayBuffer()],
  ]);
  const cache = new Map<string, Promise<unknown>>();
  const listeners = new Set<(progress: AssetProgress) => void>();
  let loaded = 0;
  let total = 0;
  const report = (): void => {
    for (const listener of listeners) listener({ loaded, total });
  };

  return {
    registerFormat(extension, parser) {
      const key = extension.toLowerCase();
      if (parsers.has(key)) throw new Error(`Asset format "${key}" is already registered`);
      parsers.set(key, parser);
    },
    load<T>(url: string): Promise<T> {
      const cached = cache.get(url);
      if (cached) return cached as Promise<T>;
      const parser = parsers.get(extensionOf(url));
      if (!parser) {
        return Promise.reject(
          new AssetLoadError(url, `no format registered for "${extensionOf(url)}"`),
        );
      }
      total++;
      report();
      const promise = (async () => {
        const response = await fetchFn(url);
        if (!response.ok) throw new AssetLoadError(url, `HTTP ${response.status}`);
        return parser(response);
      })().then(
        (value) => {
          loaded++;
          report();
          return value;
        },
        (error: unknown) => {
          cache.delete(url); // allow a retry
          total--;
          report();
          throw error;
        },
      );
      cache.set(url, promise);
      return promise as Promise<T>;
    },
    onProgress(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
