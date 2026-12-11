// Where the game server is. By default: same host as the page, under the configured path, so
// HTTPS on the page also covers the WebSocket (design-notes 1.18). A build can instead point at
// a server on another origin (e.g. a hosted test server) with VITE_GAME_SERVER_URL; that address
// must be wss:// whenever the page is served over HTTPS. A page on HTTPS never uses plain ws://.
import type { EndpointSettings } from '@colyseus/sdk';

export interface PageLocation {
  readonly protocol: string;
  readonly hostname: string;
  /** Empty when the page uses the default port. */
  readonly port: string;
}

const SECURE_PROTOCOLS = ['wss:', 'https:'];
const PLAIN_PROTOCOLS = ['ws:', 'http:'];

/** The server address from a build setting (`wss://host[:port][/path]`), or an error. */
function parseServerUrl(url: string, page: PageLocation): EndpointSettings {
  const parsed = new URL(url);
  const secure = SECURE_PROTOCOLS.includes(parsed.protocol);
  if (!secure && !PLAIN_PROTOCOLS.includes(parsed.protocol)) {
    throw new Error(`Game server address must start with wss:// or ws://, got "${url}"`);
  }
  if (!secure && page.protocol === 'https:') {
    throw new Error(`A page served over HTTPS needs a wss:// game server, got "${url}"`);
  }
  const pathname = parsed.pathname.replace(/\/+$/, '');
  return {
    hostname: parsed.hostname,
    secure,
    ...(pathname === '' ? {} : { pathname }),
    ...(parsed.port === '' ? {} : { port: Number(parsed.port) }),
  };
}

/**
 * The game server for this page: `serverUrl` (a build setting) when given, otherwise the page's
 * own host under `path`.
 */
export function serverEndpoint(
  page: PageLocation,
  path: string,
  serverUrl?: string,
): EndpointSettings {
  if (serverUrl) return parseServerUrl(serverUrl, page);
  const port = page.port === '' ? undefined : Number(page.port);
  return {
    hostname: page.hostname,
    secure: page.protocol === 'https:',
    pathname: path,
    ...(port === undefined ? {} : { port }),
  };
}
