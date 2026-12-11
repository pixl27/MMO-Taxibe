// Networking (M5), server part: registers the test room, then serves every registered room
// through Colyseus once all modules are initialized.
import { clientNetworkConfig, serverNetworkConfig, WORLD_ROOM } from '@taxibe/shared';
import { defineServerModule, type ServerModule } from '../core/index.ts';
import { createGameServer, type GameServer } from './game-server.ts';
import { worldFeatureRegistered, type WorldFeature } from './world-features.ts';
import {
  testMoverMovement,
  worldMovementRegistered,
  type WorldMovementFactory,
} from './world-movement.ts';
import { createWorldRoom, createWorldStateClass } from './world-room.ts';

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
      // Modules that depend on networking register their features in their own init()
      const features: WorldFeature[] = [];
      let stateClass: ReturnType<typeof createWorldStateClass> | undefined;
      let movement: WorldMovementFactory = testMoverMovement(
        network,
        context.config.get(clientNetworkConfig).testMover,
      );
      let movementRegistered = false;
      context.events.on(worldMovementRegistered, (factory) => {
        if (movementRegistered) {
          throw new Error(`World movement "${factory.id}": "${movement.id}" is already registered`);
        }
        movementRegistered = true;
        movement = factory;
        context.logger.info(`World movement: ${factory.id}`);
      });
      context.events.on(worldFeatureRegistered, (feature) => {
        if (features.some((f) => f.id === feature.id)) {
          throw new Error(`World feature "${feature.id}" is already registered`);
        }
        features.push(feature);
      });
      context.rooms.register(
        WORLD_ROOM,
        createWorldRoom({
          network,
          movement: () => movement,
          events: context.events,
          logger: context.logger.child(WORLD_ROOM),
          rng: context.rng.fork(WORLD_ROOM),
          features,
          stateClass: () => stateClass ?? (stateClass = createWorldStateClass(features)),
        }),
      );
      const port = options.port ?? context.env.SERVER_PORT ?? network.defaultPort;
      // Rooms are read at start, after every module has registered its own
      open = async () => {
        // Every module is initialized: build the world state now, so a clash stops the start
        stateClass = createWorldStateClass(features);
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
