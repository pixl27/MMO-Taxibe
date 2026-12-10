// Networking (M5), server part: registers the test room, then serves every registered room
// through Colyseus once all modules are initialized.
import { clientNetworkConfig, serverNetworkConfig, WORLD_ROOM } from '@taxibe/shared';
import { defineServerModule, type ServerModule } from '../core/index.ts';
import { createGameServer, type GameServer } from './game-server.ts';
import { createWorldRoom } from './world-room.ts';

export interface NetworkingModuleOptions {
  /** Overrides SERVER_PORT and the config's default port (tests and sandboxes use 0: any free port). */
  readonly port?: number;
  /** Called once listening, with the port in use and the server (tests and sandboxes). */
  readonly onListening?: (port: number, server: GameServer) => void;
}

/** A fresh networking module. The game uses the default export; tests make their own. */
export function createNetworkingModule(options: NetworkingModuleOptions = {}): ServerModule {
  let server: GameServer | undefined;
  let open: (() => Promise<void>) | undefined;

  return defineServerModule({
    id: 'networking',
    init(context) {
      const network = context.config.get(serverNetworkConfig);
      context.rooms.register(
        WORLD_ROOM,
        createWorldRoom({
          network,
          mover: context.config.get(clientNetworkConfig).testMover,
          events: context.events,
          logger: context.logger.child(WORLD_ROOM),
        }),
      );
      const port = options.port ?? context.env.SERVER_PORT ?? network.defaultPort;
      // Rooms are read at start, after every module has registered its own
      open = async () => {
        server = createGameServer({
          rooms: context.rooms,
          maxMessageBytes: network.maxMessageBytes,
          logger: context.logger,
        });
        // Listen first: `onListening?.(await listen())` would skip listening when unset
        const actualPort = await server.listen(port);
        options.onListening?.(actualPort, server);
      };
    },
    async start() {
      await open?.();
    },
    async stop() {
      await server?.stop();
      server = undefined;
    },
  });
}

export default createNetworkingModule();
