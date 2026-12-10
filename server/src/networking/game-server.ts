// The Colyseus server: one WebSocket transport, every room registered in Core's room registry.
// Plain WebSocket on purpose: TLS (HTTPS/WSS) is terminated by the reverse proxy in front of
// it, which is the only thing exposed publicly (design-notes 1.18).
import { matchMaker, Room, Server, type Transport } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import type { Logger } from '@taxibe/shared';
import type { RoomRegistry } from '../core/index.ts';

export interface GameServerOptions {
  readonly rooms: RoomRegistry;
  readonly maxMessageBytes: number;
  readonly logger: Logger;
}

export interface GameServer {
  /** Starts listening. Port 0 picks a free port. Resolves with the port in use. */
  listen(port: number): Promise<number>;
  /** Disconnects every client and closes the port. */
  stop(): Promise<void>;
  /** For tests and sandboxes: the transport (e.g. to simulate latency). */
  readonly transport: Transport;
}

type RoomClass = new (...args: never[]) => Room;

function isRoomClass(value: unknown): value is RoomClass {
  return typeof value === 'function' && value.prototype instanceof Room;
}

export function createGameServer(options: GameServerOptions): GameServer {
  const transport = new WebSocketTransport({ maxPayload: options.maxMessageBytes });
  // gracefullyShutdown: false: Core's bootstrap owns process signals and shutdown order
  // greet: false: no banner and sponsor links in the server log
  const server = new Server({ transport, gracefullyShutdown: false, greet: false });

  for (const name of options.rooms.names()) {
    const definition = options.rooms.get(name);
    if (!isRoomClass(definition)) {
      throw new TypeError(`Room "${name}" must be registered as a Colyseus Room class`);
    }
    server.define(name, definition as never);
  }

  let listening = false;
  return {
    transport,
    async listen(port) {
      await server.listen(port);
      listening = true;
      const address = transport.server?.address();
      const actual = typeof address === 'object' && address ? address.port : port;
      options.logger.info(
        `Listening on port ${actual}, rooms: ${options.rooms.names().join(', ')}`,
      );
      return actual;
    },
    async stop() {
      if (!listening) return;
      listening = false;
      await server.gracefullyShutdown(false);
      // Colyseus keeps room definitions in a process-wide match-maker; forget them so the
      // server can be created again in the same process (tests, sandboxes)
      for (const name of options.rooms.names()) matchMaker.removeRoomType(name);
    },
  };
}
