// What the screen is told: the next light with its distance, offenses judged here only offline,
// and the server's fines online.
import { readFileSync } from 'node:fs';
import {
  connectionStatusChanged,
  createEventBus,
  generateTrafficSigns,
  LIGHT_PHASE_STATE_FIELD,
  messageFromServer,
  offenseFined,
  ridingChanged,
  roadSignalChanged,
  roomJoined,
  TRAFFIC_MESSAGES,
  vehicleTelemetry,
  type OffenseNotice,
  type RoadSignalView,
  type TrafficConfig,
  type VehicleTelemetry,
} from '@taxibe/shared';
import { describe, expect, it } from 'vitest';
import { createTrafficWatch } from './organisms/traffic-watch.ts';

const base = JSON.parse(
  readFileSync(new URL('../../../shared/config/client/traffic.json', import.meta.url), 'utf8'),
) as TrafficConfig;
const cfg: TrafficConfig = { ...base, signs: { ...base.signs, lightChance: 1 } };
const signs = generateTrafficSigns({ xs: [0, 60, 120], zs: [0, 60, 120], width: 12 }, 'test', cfg);
const FRAME = 0.05;

function setup() {
  const events = createEventBus();
  const views: (RoadSignalView | null)[] = [];
  const fined: OffenseNotice[] = [];
  events.on(roadSignalChanged, (view) => views.push(view));
  events.on(offenseFined, (notice) => fined.push(notice));
  const watch = createTrafficWatch(events, signs, cfg);
  /** Toward +X on the street z = 60, whose crossing at x = 60 has lights. */
  const at = (x: number, speedKmh: number): void => {
    const position = [x, 0, 63] as const;
    events.emit(vehicleTelemetry, { position, speedKmh, yaw: Math.PI / 2 } as VehicleTelemetry);
    watch.frame(FRAME);
  };
  return { events, views, fined, watch, at };
}

const join = (t: ReturnType<typeof setup>, phase: number): void => {
  const state = { [LIGHT_PHASE_STATE_FIELD]: phase };
  t.events.emit(roomJoined, { sessionId: 'a', state } as never);
};

describe('createTrafficWatch', () => {
  it('shows the limit, then the light ahead from close', () => {
    const t = setup();
    const { axis } = signs.junctions[1]![1]!;
    join(t, axis === 'x' ? 2 : 0);
    t.at(2, 30);
    expect(t.views.at(-1)).toEqual({ limitKmh: 50, tooFast: false });
    t.at(22.5, 70);
    expect(t.views.at(-1)).toEqual({
      limitKmh: 50,
      tooFast: true,
      ahead: { kind: 'red', meters: 30 },
    });
    t.at(3000, 70);
    expect(t.views.at(-1)).toBeNull();
  });

  it('shows nothing while riding', () => {
    const t = setup();
    t.at(22.5, 30);
    t.events.emit(ridingChanged, { busId: 'b' });
    t.watch.frame(FRAME);
    expect(t.views.at(-1)).toBeNull();
  });

  it('judges offline without a fine, and leaves it to the server online', () => {
    const speeding = (t: ReturnType<typeof setup>): void => {
      for (let k = 0; k * FRAME < 3; k++) t.at(10 + (k % 20), 90);
    };
    const offline = setup();
    speeding(offline);
    expect(offline.fined).toContainEqual({ offense: 'speeding', fineAriary: 0 });

    const online = setup();
    join(online, 0);
    speeding(online);
    expect(online.fined).toEqual([]);
    const payload = { offense: 'redLight', fineAriary: 3000 };
    online.events.emit(messageFromServer, { type: TRAFFIC_MESSAGES.fined, payload });
    expect(online.fined).toEqual([payload]);

    online.events.emit(connectionStatusChanged, { status: 'offline' } as never);
    speeding(online);
    expect(online.fined.at(-1)).toEqual({ offense: 'speeding', fineAriary: 0 });
  });
});
