// Node side of the bus interior editor: reads the vehicles and their interiors from shared/data/,
// and saves an interior after validating it with the vehicles module's schema and checks (the same
// ones `pnpm validate` runs). Served by the Studio's Vite dev server (local only) under /api/.
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  discoverDataSchemas,
  readModuleDataFiles,
  sharedPaths,
  validateModuleData,
} from '@taxibe/shared/node';
import { groundInBody, type VehicleSpec } from '@taxibe/shared';
import { format } from 'prettier';
import type { Plugin } from 'vite';

const VEHICLES = 'vehicles';
const INTERIORS = 'vehicle-interiors';
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_BODY_BYTES = 256 * 1024;

export interface DataDirs {
  readonly src?: string;
  readonly data?: string;
}

/** What the editor needs to know about a vehicle type. */
export interface VehicleSummary {
  readonly id: string;
  /** Body model, relative to the client's public folder. */
  readonly model: string;
  readonly bodyOffsetY: number;
  /** Ground under the vehicle at rest, in its body frame (interior heights start there). */
  readonly ground: number;
  readonly hasInterior: boolean;
}

export async function listVehicles(dirs: DataDirs = {}): Promise<VehicleSummary[]> {
  const vehicles = await readModuleDataFiles(VEHICLES, dirs.data);
  const interiors = await readModuleDataFiles(INTERIORS, dirs.data);
  return [...vehicles.files.values()].map((value) => {
    const spec = value as VehicleSpec;
    return {
      id: spec.id,
      model: spec.models.body,
      bodyOffsetY: spec.bodyOffsetY,
      ground: groundInBody(spec.wheels),
      hasInterior: interiors.files.has(spec.id),
    };
  });
}

export async function readInterior(id: string, dirs: DataDirs = {}): Promise<unknown> {
  if (!ID.test(id)) return undefined;
  return (await readModuleDataFiles(INTERIORS, dirs.data)).files.get(id);
}

export type SaveResult =
  { readonly ok: true } | { readonly ok: false; readonly problems: string[] };

/** Validates an interior and writes shared/data/vehicle-interiors/<id>.json (Prettier-formatted). */
export async function saveInterior(
  id: string,
  interior: unknown,
  dirs: DataDirs = {},
): Promise<SaveResult> {
  if (!ID.test(id)) return { ok: false, problems: [`"${id}" is not a valid vehicle id`] };
  const vehicles = await readModuleDataFiles(VEHICLES, dirs.data);
  if (!vehicles.files.has(id)) return { ok: false, problems: [`there is no vehicle "${id}"`] };
  const entry = (await discoverDataSchemas(dirs.src)).find((e) => e.module === INTERIORS);
  if (!entry) return { ok: false, problems: [`no data schema for "${INTERIORS}"`] };
  const { problems } = validateModuleData(entry, new Map([[id, interior]]));
  if (problems.length > 0) return { ok: false, problems };
  const file = path.join(dirs.data ?? sharedPaths.data, INTERIORS, `${id}.json`);
  await writeFile(
    file,
    await format(JSON.stringify(interior, null, 2), { filepath: file }),
    'utf8',
  );
  return { ok: true };
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('body too large'));
        request.destroy();
      } else chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    request.on('error', reject);
  });
}

function send(response: ServerResponse, status: number, value: unknown): void {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json');
  response.end(JSON.stringify(value));
}

/** Vite plugin: GET /api/vehicles, GET and PUT /api/interiors/<id>. */
export function interiorFilesPlugin(dirs: DataDirs = {}): Plugin {
  return {
    name: 'taxibe-studio-interiors',
    configureServer(server) {
      server.middlewares.use('/api', (request, response, next) => {
        const url = new URL(request.url ?? '/', 'http://studio');
        const match = /^\/interiors\/([^/]+)$/.exec(url.pathname);
        void (async () => {
          if (url.pathname === '/vehicles' && request.method === 'GET') {
            send(response, 200, await listVehicles(dirs));
          } else if (match && request.method === 'GET') {
            const interior = await readInterior(match[1]!, dirs);
            if (interior === undefined) send(response, 404, { error: 'no interior' });
            else send(response, 200, interior);
          } else if (match && request.method === 'PUT') {
            let body: unknown;
            try {
              body = JSON.parse(await readBody(request));
            } catch (error) {
              send(response, 400, { ok: false, problems: [(error as Error).message] });
              return;
            }
            const result = await saveInterior(match[1]!, body, dirs);
            send(response, result.ok ? 200 : 422, result);
          } else next();
        })().catch((error: unknown) =>
          send(response, 500, { ok: false, problems: [(error as Error).message] }),
        );
      });
    },
  };
}
