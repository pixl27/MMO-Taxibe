// Asset pipeline (M24): turns the source models in assets/ into the small files the client
// downloads. For each entry of models.json: remove unused and duplicate data, resize textures and
// convert them to WebP, then compress the meshes with meshopt.
// Run from the repo root: pnpm assets
import { mkdir, readFile, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { parseModelList, type ModelEntry } from './model-list.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

async function optimize(io: NodeIO, entry: ModelEntry): Promise<void> {
  const source = resolve(repoRoot, entry.source);
  const output = resolve(repoRoot, entry.output);
  const document = await io.read(source);
  await document.transform(
    prune(),
    dedup(),
    weld(),
    // shortcut: WebP saves download size but not GPU memory; switch to KTX2 (etc1s/uastc) once
    // the KTX-Software `toktx` binary is part of the toolchain (design-notes 7.7).
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      resize: [entry.maxTextureSize, entry.maxTextureSize],
    }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  await mkdir(dirname(output), { recursive: true });
  await io.write(output, document);
  const before = (await stat(source)).size;
  const after = (await stat(output)).size;
  console.log(`${entry.output}: ${mb(before)} → ${mb(after)}`);
}

function mb(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(2)} MB`;
}

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder,
  'meshopt.decoder': MeshoptDecoder,
});
const list = parseModelList(
  JSON.parse(await readFile(resolve(repoRoot, 'tools/assets/models.json'), 'utf8')),
);
for (const entry of list) await optimize(io, entry);
