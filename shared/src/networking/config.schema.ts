// Config schemas for Networking (M5). Values: shared/config/client/network.json and
// shared/config/server/network.json. Each value documents its unit and range (rule 11).
import { defineConfigSchema, z } from '../schema.ts';

export const clientNetworkConfigSchema = z.strictObject({
  path: z
    .string()
    .regex(/^\/[a-z0-9-]+$/, 'like "/net"')
    .describe(
      'URL path the game server is reached under, on the same host as the game page. The reverse proxy (and the dev server) forwards it to the game server, so the page and the server share one origin and HTTPS covers both.',
    ),
  reconnect: z.strictObject({
    maxRetries: z
      .number()
      .int()
      .min(0)
      .max(100)
      .describe('Reconnection attempts after a dropped connection before giving up.'),
    minDelayMs: z
      .number()
      .int()
      .min(50)
      .max(10_000)
      .describe('Wait before the first reconnection attempt. Unit: milliseconds.'),
    maxDelayMs: z
      .number()
      .int()
      .min(100)
      .max(60_000)
      .describe('Longest wait between attempts (the wait grows each time). Unit: milliseconds.'),
    minUptimeMs: z
      .number()
      .int()
      .min(0)
      .max(60_000)
      .describe(
        'A connection must have been up this long to be reconnected automatically (stops reconnect loops when the server keeps refusing). Unit: milliseconds.',
      ),
    storageKey: z
      .string()
      .min(1)
      .describe(
        "Per-tab storage (sessionStorage) key keeping the seat's reconnection token, so a reloaded or reopened tab takes its held seat back.",
      ),
  }),
  interpolationDelayMs: z
    .number()
    .int()
    .min(0)
    .max(1000)
    .describe(
      'How far in the past other players are drawn, so their movement stays smooth between server updates. Higher = smoother on bad networks but more delayed. Unit: milliseconds.',
    ),
  correctionSmoothingMs: z
    .number()
    .int()
    .min(0)
    .max(1000)
    .describe(
      "Time over which a correction from the server to the player's own predicted position is blended in, so it never jumps. Unit: milliseconds.",
    ),
  correctionSnapMeters: z
    .number()
    .positive()
    .max(1000)
    .describe(
      "A correction of the player's own vehicle bigger than this is a jump (respawn, reset), not an error: it is shown at once instead of blended in. Unit: meters.",
    ),
  testMover: z
    .strictObject({
      speedMetersPerSecond: z
        .number()
        .positive()
        .max(50)
        .describe('Speed at full throttle. Unit: meters per second.'),
      turnRadiansPerSecond: z
        .number()
        .positive()
        .max(10)
        .describe('Turn rate at full steering. Unit: radians per second.'),
    })
    .describe(
      'Stand-in movement (a moving dot) used until driving (M4) runs on the server. Shared by server and client prediction.',
    ),
});

export const serverNetworkConfigSchema = z.strictObject({
  defaultPort: z
    .number()
    .int()
    .min(1)
    .max(65_535)
    .describe('Port the game server listens on when SERVER_PORT is not set.'),
  maxPlayers: z.number().int().min(1).max(500).describe('Players per room (MVP: about 20).'),
  ticksPerSecond: z
    .number()
    .int()
    .min(10)
    .max(60)
    .describe(
      'Server simulation steps per second. Also the rate clients send inputs and predict at (sent to them when they join). Unit: steps per second.',
    ),
  patchesPerSecond: z
    .number()
    .int()
    .min(1)
    .max(60)
    .describe(
      'State updates sent to clients per second. Lower saves mobile data; prediction and interpolation hide the gaps. Unit: updates per second.',
    ),
  reconnectSeconds: z
    .number()
    .int()
    .min(0)
    .max(600)
    .describe(
      'How long a dropped player keeps their seat (and position) while their client reconnects. Unit: seconds.',
    ),
  maxMessagesPerSecond: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .describe(
      'Rate limit: a client sending more messages than this per second is disconnected. Must stay well above ticksPerSecond. Unit: messages per second.',
    ),
  maxMessageBytes: z
    .number()
    .int()
    .min(256)
    .max(1_048_576)
    .describe('Largest message a client may send; bigger ones close the connection. Unit: bytes.'),
  inputBufferSize: z
    .number()
    .int()
    .min(1)
    .max(256)
    .describe(
      'Inputs kept per player while waiting for the next server step; older ones are dropped.',
    ),
  playerName: z.strictObject({
    minLength: z.number().int().min(1).max(32).describe('Shortest player name. Unit: characters.'),
    maxLength: z.number().int().min(1).max(64).describe('Longest player name. Unit: characters.'),
  }),
  spawnSpacingMeters: z
    .number()
    .positive()
    .max(100)
    .describe('Distance between the spawn points of the test room. Unit: meters.'),
});

export type ClientNetworkConfig = z.infer<typeof clientNetworkConfigSchema>;
export type ServerNetworkConfig = z.infer<typeof serverNetworkConfigSchema>;

export const configSchemas = [
  defineConfigSchema('client', 'network', clientNetworkConfigSchema),
  defineConfigSchema('server', 'network', serverNetworkConfigSchema),
];
