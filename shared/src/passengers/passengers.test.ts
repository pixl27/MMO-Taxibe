import { beforeAll, describe, expect, it } from 'vitest';
import { configId } from '../core/config-reader.ts';
import { loadConfig } from '../core/node/config-files.ts';
import type { PassengersConfig } from './config.schema.ts';
import {
  acceptRun,
  canAccept,
  createRunState,
  runView,
  stepRun,
  type BusSample,
  type RunEvent,
  type RunRoute,
  type RunState,
} from './run.ts';

let cfg: PassengersConfig['run'];

beforeAll(async () => {
  const all = (await loadConfig()).get(configId('client', 'passengers')) as PassengersConfig;
  cfg = { ...all.run, waitingPerStop: [2, 3], busCap: 50 };
});

// Four stops 100 m apart on a straight line; the loop closes back to stop 0
const route: RunRoute = {
  id: 'test',
  stops: [0, 1, 2, 3].map((k) => ({ id: `stop-${k}`, position: [k * 100, 0] as const })),
};
const stoppedAt = (k: number): BusSample => ({ position: [k * 100, 0], speedKmh: 0 });
const driving: BusSample = { position: [50, 40], speedKmh: 30 };

/** Steps until nothing more happens at this stop; returns every event. */
const dwell = (state: RunState, bus: BusSample, seconds = 60, dt = 0.1): RunEvent[] => {
  const events: RunEvent[] = [];
  for (let t = 0; t < seconds; t += dt) events.push(...stepRun(state, route, bus, dt, cfg));
  return events;
};
const started = (): RunState => {
  const state = createRunState();
  acceptRun(state, route, cfg);
  return state;
};

describe('bus run', () => {
  it('is offered only to a free bus standing at the terminus', () => {
    const state = createRunState();
    expect(canAccept(state, route, stoppedAt(0), cfg)).toBe(true);
    expect(canAccept(state, route, stoppedAt(1), cfg)).toBe(false);
    expect(canAccept(state, route, { ...stoppedAt(0), speedKmh: 20 }, cfg)).toBe(false);
    acceptRun(state, route, cfg);
    expect(state.status).toBe('working');
    expect(canAccept(state, route, stoppedAt(0), cfg)).toBe(false);
  });

  it('gives the same passengers for the same run, and others for the next run', () => {
    expect(started().waiting).toEqual(started().waiting);
    const next = createRunState();
    next.runs = 1;
    acceptRun(next, route, cfg);
    expect(next.waiting).not.toEqual(started().waiting);
  });

  it('gives every passenger a stop further along the route', () => {
    const state = started();
    expect(state.waiting.length).toBeGreaterThan(0);
    for (const p of state.waiting) {
      expect(p.to).toBeGreaterThan(p.from);
      expect(p.to).toBeLessThanOrEqual(route.stops.length);
    }
  });

  it('boards people one by one while the bus stands at their stop', () => {
    const state = started();
    const atTerminus = state.waiting.filter((p) => p.from === 0).length;
    expect(stepRun(state, route, stoppedAt(0), cfg.boardSeconds * 0.5, cfg)).toEqual([]);
    const events = dwell(state, stoppedAt(0));
    expect(events.filter((e) => e.type === 'boarded')).toHaveLength(atTerminus);
    expect(state.riders).toHaveLength(atTerminus);
  });

  it('does nothing while the bus drives past', () => {
    const state = started();
    dwell(state, stoppedAt(0));
    const riders = state.riders.length;
    expect(dwell(state, { ...stoppedAt(1), speedKmh: 40 })).toEqual([]);
    expect(state.riders).toHaveLength(riders);
  });

  it('drops each rider at their own stop', () => {
    const state = started();
    const all = [...state.waiting];
    const dropped = new Map<string, number>();
    for (const k of [0, 1, 2, 3, 0]) {
      dwell(state, driving, 1);
      for (const e of dwell(state, stoppedAt(k))) {
        if (e.type === 'alighted') dropped.set(e.passenger.id, e.visit);
      }
    }
    expect(dropped.size).toBe(all.length);
    for (const p of all) expect(dropped.get(p.id)).toBe(p.to);
  });

  it('ends the run back at the terminus and frees the bus', () => {
    const state = started();
    const events: RunEvent[] = [];
    for (const k of [0, 1, 2, 3, 0]) {
      dwell(state, driving, 1);
      events.push(...dwell(state, stoppedAt(k)));
    }
    expect(events.at(-1)).toMatchObject({ type: 'finished' });
    expect(state.status).toBe('free');
    expect(state.runs).toBe(1);
    expect(canAccept(state, route, stoppedAt(0), cfg)).toBe(true);
  });

  it('does not end the run when the bus stops again at the terminus before leaving it', () => {
    const state = started();
    dwell(state, stoppedAt(0));
    dwell(state, { position: [3, 0], speedKmh: 10 }, 1);
    dwell(state, { position: [3, 0], speedKmh: 0 });
    expect(state.status).toBe('working');
  });

  it('never takes more riders than the bus cap', () => {
    const small = { ...cfg, busCap: 1, waitingPerStop: [3, 3] as [number, number] };
    const state = createRunState();
    acceptRun(state, route, small);
    for (let t = 0; t < 60; t += 0.1) stepRun(state, route, stoppedAt(0), 0.1, small);
    expect(state.riders).toHaveLength(1);
  });

  it('leaves people behind at a skipped stop and drops riders who passed theirs', () => {
    const state = started();
    dwell(state, stoppedAt(0));
    const forStop1 = state.riders.filter((p) => p.to === 1).length;
    const waiting1 = state.waiting.filter((p) => p.from === 1).length;
    dwell(state, driving, 1);
    const events = dwell(state, stoppedAt(2));
    expect(events.filter((e) => e.type === 'missed')).toHaveLength(waiting1);
    const off = events.filter((e) => e.type === 'alighted' && e.passenger.to === 1);
    expect(off).toHaveLength(forStop1);
  });

  it('shows the next stop and who gets off there', () => {
    const state = started();
    dwell(state, stoppedAt(0));
    const view = runView(state, route, driving, cfg);
    expect(view.status).toBe('working');
    expect(view.nextStop).toBe(1);
    expect(view.gettingOff).toBe(state.riders.filter((p) => p.to === 1).length);
    expect(view.waitingThere).toBe(state.waiting.filter((p) => p.from === 1).length);
    expect(runView(createRunState(), route, stoppedAt(0), cfg)).toMatchObject({
      status: 'free',
      canAccept: true,
      nextStop: null,
    });
  });
});
