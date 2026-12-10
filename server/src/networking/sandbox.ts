// Networking sandbox (M5): the real server with two headless test clients ("bots") driving dots,
// with simulated network lag and one dropped connection that reconnects.
// Run: pnpm --filter @taxibe/server sandbox:networking
import { applySimulatedLatency } from '@colyseus/core';
import { Client, CloseCode, type Room } from '@colyseus/sdk';
import {
  clientNetworkConfig,
  MoveInput,
  MS_PER_SECOND,
  playerConnected,
  playerDropped,
  playerLeft,
  playerReconnected,
  WORLD_ROOM,
  type WorldState,
} from '@taxibe/shared';
import { defineServerModule, startServer } from '../core/index.ts';
import { createNetworkingModule } from './module.ts';

// Sandbox scenario (developer script, not game values)
const LAG_MS = 120;
const RUN_SECONDS = 7;
const DROP_AT_SECONDS = 3;
const STEPS_PER_SECOND = 30;
const REPORT_EVERY_SECONDS = 1;

const recorder = defineServerModule({
  id: 'sandbox-recorder',
  init(ctx) {
    for (const [label, event] of [
      ['connected', playerConnected],
      ['dropped', playerDropped],
      ['reconnected', playerReconnected],
      ['left', playerLeft],
    ] as const) {
      ctx.events.on(event, ({ name }) => console.info(`[event] ${name} ${label}`));
    }
  },
});

let port = 0;
const server = await startServer({
  modules: [
    createNetworkingModule({
      port: 0,
      onListening: (listeningPort, game) => {
        port = listeningPort;
        applySimulatedLatency(game.transport, LAG_MS);
      },
    }),
    recorder,
  ],
  handleSignals: false,
});
console.info(`[sandbox] server on port ${port}, simulated lag ${LAG_MS} ms (round trip)`);

interface Bot {
  readonly name: string;
  readonly room: Room<unknown, WorldState>;
  readonly throttle: number;
  readonly steer: number;
}

async function joinBot(name: string, throttle: number, steer: number): Promise<Bot> {
  const client = new Client({ hostname: 'localhost', port, secure: false });
  const room = await client.joinOrCreate<WorldState>(WORLD_ROOM, { name });
  const reconnect = server.config.get(clientNetworkConfig).reconnect;
  room.reconnection.minUptime = reconnect.minUptimeMs;
  room.reconnection.minDelay = reconnect.minDelayMs;
  room.onDrop(() => console.info(`[${name}] connection dropped, reconnecting...`));
  room.onReconnect(() => console.info(`[${name}] reconnected`));
  return { name, room, throttle, steer };
}

const bots = [await joinBot('Rabe', 1, 0), await joinBot('Soa', 1, 0.5)];
const inputs = bots.map((bot) => bot.room.input({ type: MoveInput, mode: 'reliable' }));

let step = 0;
const timer = setInterval(() => {
  step++;
  bots.forEach((bot, i) => {
    const input = inputs[i]!;
    input.data.throttle = bot.throttle;
    input.data.steer = bot.steer;
    input.send();
  });
  if (step === DROP_AT_SECONDS * STEPS_PER_SECOND) {
    console.info("[sandbox] dropping Rabe's connection on purpose");
    bots[0]!.room.connection.close(CloseCode.MAY_TRY_RECONNECT);
  }
  if (step % (REPORT_EVERY_SECONDS * STEPS_PER_SECOND) === 0) {
    const players: string[] = [];
    bots[1]!.room.state.players.forEach((p) => {
      players.push(
        `${p.name} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})${p.connected ? '' : ' [seat held]'}`,
      );
    });
    console.info(`[t=${step / STEPS_PER_SECOND}s] as seen by Soa: ${players.join(', ')}`);
  }
}, MS_PER_SECOND / STEPS_PER_SECOND);

await new Promise((resolve) => setTimeout(resolve, RUN_SECONDS * MS_PER_SECOND));
clearInterval(timer);
for (const bot of bots) await bot.room.leave(true);
await server.stop();
