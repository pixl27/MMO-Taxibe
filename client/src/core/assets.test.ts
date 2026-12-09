import { describe, expect, it, vi } from 'vitest';
import { AssetLoadError, createAssetLoader, type AssetProgress } from './assets.ts';

const jsonResponse = (value: unknown, status = 200): Response =>
  new Response(JSON.stringify(value), { status });

describe('asset loader', () => {
  it('loads JSON and downloads each URL only once', async () => {
    const fetchFn = vi.fn(async () => jsonResponse({ ok: true }));
    const loader = createAssetLoader(fetchFn);
    const [a, b] = await Promise.all([loader.load('/data/a.json'), loader.load('/data/a.json')]);
    expect(a).toEqual({ ok: true });
    expect(b).toBe(a);
    expect(fetchFn).toHaveBeenCalledOnce();
  });

  it('reports progress', async () => {
    const loader = createAssetLoader(async () => jsonResponse({}));
    const progress: AssetProgress[] = [];
    loader.onProgress((p) => progress.push(p));
    await loader.load('/x.json');
    expect(progress.at(-1)).toEqual({ loaded: 1, total: 1 });
  });

  it('uses registered formats', async () => {
    const loader = createAssetLoader(async () => new Response('hello'));
    loader.registerFormat('txt', (r) => r.text());
    await expect(loader.load('/readme.txt?v=2')).resolves.toBe('hello');
    expect(() => loader.registerFormat('txt', (r) => r.text())).toThrow();
  });

  it('fails clearly for unknown formats and HTTP errors, and allows a retry', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({}, 404))
      .mockResolvedValueOnce(jsonResponse({ second: true }));
    const loader = createAssetLoader(fetchFn);
    await expect(loader.load('/model.xyz')).rejects.toThrow(AssetLoadError);
    await expect(loader.load('/a.json')).rejects.toThrow('HTTP 404');
    await expect(loader.load('/a.json')).resolves.toEqual({ second: true });
  });
});
