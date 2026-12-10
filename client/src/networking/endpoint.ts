// Where the game server is: same host as the page, under the configured path. A page served
// over HTTPS always uses WSS (encrypted), never plain WebSocket (design-notes 1.18).
import type { EndpointSettings } from '@colyseus/sdk';

export interface PageLocation {
  readonly protocol: string;
  readonly hostname: string;
  /** Empty when the page uses the default port. */
  readonly port: string;
}

export function serverEndpoint(page: PageLocation, path: string): EndpointSettings {
  const port = page.port === '' ? undefined : Number(page.port);
  return {
    hostname: page.hostname,
    secure: page.protocol === 'https:',
    pathname: path,
    ...(port === undefined ? {} : { port }),
  };
}
