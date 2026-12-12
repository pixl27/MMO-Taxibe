// Parts: buying, upgrading and fitting rules, a car known only by its file, the shipped cars (links, text, fairness), and the shop's
// estimates against the real physics.
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import drivingJson from '../../config/client/driving.json' with { type: 'json' };
import vanJson from '../../data/vehicles/van.json' with { type: 'json' };
import fr from '../../i18n/upkeep/fr.json' with { type: 'json' };
import mg from '../../i18n/upkeep/mg.json' with { type: 'json' };
import {
  createPhysicsWorld,
  createVehicleBody,
  initPhysics,
  RAPIER,
  yawQuat,
  type VehicleControls,
} from '../physics/index.ts';
import { MAX_SPEED } from '../networking/state.ts';
import { KMH_PER_MPS, type DrivingConfig, type VehicleSpec } from '../vehicles/index.ts';
import { carSetupSchema, checkCarSetups, type CarSetup } from './data.schema.ts';
import { parsePartRefusal, parsePartRequest } from './messages.ts';
import {
  applyPartRequest,
  NO_PARTS,
  partPrice,
  partsShopView,
  specWithParts,
  type PartRequest,
  type VehicleParts,
} from './parts.ts';
import { PartsState, readParts, writeParts } from './state.ts';
import { vehicleStats } from './stats.ts';

const cfg = drivingJson as DrivingConfig;
const van = vanJson as unknown as VehicleSpec;
const STEP = 1 / 60;
/** The wire clamps speeds above this. Unit: km/h. */
const WIRE_MAX_KMH = MAX_SPEED * KMH_PER_MPS;

const readFolder = (path: string): Map<string, unknown> => {
  const folder = new URL(path, import.meta.url);
  return new Map(
    readdirSync(folder).map((file) => [
      file.replace('.json', ''),
      JSON.parse(readFileSync(new URL(file, folder), 'utf8')) as unknown,
    ]),
  );
};
const vehicles = readFolder('../../data/vehicles/');
const setups = new Map(
  [...readFolder('../../data/upkeep/')].map(([file, json]) => [file, carSetupSchema.parse(json)]),
);
const vanSetup = setups.get('van')!;

/** Buys levels in order ("intake:2" buys levels 1 and 2); every one must be accepted. */
function buy(setup: CarSetup, ...wanted: string[]): VehicleParts {
  let parts = NO_PARTS;
  for (const entry of wanted) {
    const [partId, top] = entry.split(':') as [string, string];
    for (let level = (parts.owned[partId] ?? 0) + 1; level <= Number(top); level++) {
      const next = applyPartRequest(setup, parts, { action: 'buy', partId, level });
      if (typeof next === 'string') throw new Error(`${partId} ${level}: ${next}`);
      parts = next;
    }
  }
  return parts;
}
const act = (parts: VehicleParts, request: PartRequest) =>
  applyPartRequest(vanSetup, parts, request);
const TURBO = ['intake:1', 'exhaust:1', 'engine-map:2', 'turbo:2'];
const stats = (spec: VehicleSpec) => vehicleStats(spec, cfg, STEP);

beforeAll(() => initPhysics());

describe('buying, upgrading and fitting parts', () => {
  it('buys levels one after the other, each once', () => {
    const first = buy(vanSetup, 'intake:1');
    expect(first).toEqual({ owned: { intake: 1 }, fitted: ['intake'] });
    const level = (n: number) => act(first, { action: 'buy', partId: 'intake', level: n });
    // A late second click asks for the level already owned: nothing is bought twice
    expect(level(1)).toBe('owned');
    expect(level(3)).toBe('locked');
    expect(level(4)).toBe('unknown');
    expect(level(2)).toEqual({ owned: { intake: 2 }, fitted: ['intake'] });
  });

  it('refuses unknown, locked and unowned parts', () => {
    expect(act(NO_PARTS, { action: 'buy', partId: 'nitro', level: 1 })).toBe('unknown');
    expect(act(NO_PARTS, { action: 'buy', partId: 'turbo', level: 1 })).toBe('locked');
    expect(act(NO_PARTS, { action: 'fit', partId: 'intake' })).toBe('notOwned');
    expect(act(NO_PARTS, { action: 'remove', partId: 'intake' })).toBe('notFitted');
  });

  it('a part can need a level of another one', () => {
    const low = buy(vanSetup, 'intake:1', 'exhaust:1', 'engine-map:1');
    expect(act(low, { action: 'buy', partId: 'turbo', level: 1 })).toBe('locked');
    expect(buy(vanSetup, ...TURBO).fitted).toContain('turbo');
  });

  it('swaps conflicting parts and takes off what needed them; levels stay owned', () => {
    const turbo = buy(vanSetup, ...TURBO, 'pistons:1');
    const swapped = act(turbo, {
      action: 'buy',
      partId: 'supercharger',
      level: 1,
    }) as VehicleParts;
    expect(swapped.fitted).toEqual(['intake', 'exhaust', 'engine-map', 'supercharger']);
    expect(swapped.owned).toMatchObject({ turbo: 2, pistons: 1 });
    const back = act(swapped, { action: 'fit', partId: 'turbo' }) as VehicleParts;
    expect(back.fitted).toEqual(['intake', 'exhaust', 'engine-map', 'turbo']);
  });

  it('removing a part takes off everything built on it', () => {
    const parts = buy(vanSetup, ...TURBO, 'brakes:1');
    const left = act(parts, { action: 'remove', partId: 'intake' }) as VehicleParts;
    expect(left.fitted).toEqual(['brakes']);
  });

  it('computes the vehicle from the base: a level replaces the one before it', () => {
    const effect = vanSetup.parts.find(({ id }) => id === 'brakes')!.levels[1]!.effects.brakeForce!;
    const parts = buy(vanSetup, 'brakes:2', 'light-seats:1');
    const tuned = specWithParts(van, vanSetup, parts);
    expect(tuned.performance.brakeForce).toBeCloseTo(van.performance.brakeForce * effect);
    expect(specWithParts(van, vanSetup, NO_PARTS)).toEqual(van);
    // The order parts were fitted in doesn't matter
    const reversed = { ...parts, fitted: [...parts.fitted].reverse() };
    expect(specWithParts(van, vanSetup, reversed)).toEqual(tuned);
  });

  it('shows the level, the offer, what is missing, what comes off and the numbers after', () => {
    const view = partsShopView(van, vanSetup, buy(vanSetup, ...TURBO), 5_000, stats);
    const part = (id: string) => view.parts.find((p) => p.id === id)!;
    expect(view.balance).toBe(5_000);
    expect(part('turbo')).toMatchObject({
      state: 'fitted',
      level: 2,
      tierKeys: vanSetup.tiers,
      offer: { action: 'buy', level: 3, priceAriary: partPrice(vanSetup, 'turbo', 3) },
    });
    expect(part('turbo').after!.secondsTo100).toBeLessThan(view.stats.secondsTo100);
    expect(part('supercharger')).toMatchObject({
      state: 'available',
      comesOff: ['upkeep.parts.turbo.name'],
    });
    expect(part('intake').removedWith).toHaveLength(3);

    const stock = partsShopView(van, vanSetup, NO_PARTS, undefined, stats);
    expect(stock.parts.find((p) => p.id === 'turbo')).toMatchObject({
      state: 'locked',
      offer: undefined,
      missing: [{ nameKey: 'upkeep.parts.engineMap.name', tierKey: vanSetup.tiers[1] }],
      after: undefined,
    });
    const full = partsShopView(van, vanSetup, buy(vanSetup, 'brakes:3'), undefined, stats);
    expect(full.parts.find((p) => p.id === 'brakes')!.offer).toBeUndefined();
  });

  it('checks messages and carries parts through the synced state', () => {
    const request = { action: 'buy', partId: 'intake', level: 1 };
    expect(parsePartRequest(request)).toEqual(request);
    expect(parsePartRequest({ action: 'fit', partId: 'intake' })).toEqual({
      action: 'fit',
      partId: 'intake',
    });
    for (const bad of [
      null,
      'buy',
      [],
      { action: 'steal', partId: 'x' },
      { action: 'buy' },
      { action: 'buy', partId: 'intake' },
      { ...request, level: 0 },
      { ...request, level: 1.5 },
      { ...request, level: '1' },
      { ...request, partId: 'x'.repeat(65) },
    ]) {
      expect(parsePartRequest(bad)).toBeUndefined();
    }
    expect(parsePartRefusal({ reason: 'noMoney' })).toBe('noMoney');
    expect(parsePartRefusal({ reason: 'other' })).toBeUndefined();
    const state = new PartsState();
    expect(readParts(state)).toEqual(NO_PARTS);
    const parts = buy(vanSetup, 'intake:2', 'exhaust:1');
    writeParts(state, parts);
    expect(readParts(state)).toEqual(parts);
  });
});

describe('another car, from its file alone', () => {
  const LEVELS = 7;
  const setup = carSetupSchema.parse({
    vehicle: 'other',
    tiers: ['street', 'sport', 'pro', 'race', 'ultra', 'elite', 'legend'].map(
      (name) => `upkeep.tiers.${name}`,
    ),
    parts: [
      {
        id: 'motor',
        category: 'engine',
        nameKey: 'upkeep.parts.engineMap.name',
        textKey: 'upkeep.parts.engineMap.text',
        levels: Array.from({ length: LEVELS }, (_, i) => ({
          priceAriary: (i + 1) * 10_000,
          effects: { engineForce: 1 + (i + 1) / 100 },
        })),
      },
    ],
  });

  it('has its own parts, sections and seven levels', () => {
    expect(checkCarSetups(new Map([['other', setup]]))).toEqual([]);
    const parts = buy(setup, `motor:${LEVELS}`);
    const view = partsShopView(van, setup, parts, undefined, stats);
    expect(view.categories).toEqual(['engine']);
    expect(view.parts[0]).toMatchObject({ level: LEVELS, offer: undefined });
    expect(view.parts[0]!.tierKeys).toHaveLength(LEVELS);
    expect(specWithParts(van, setup, parts).performance.engineForce).toBeCloseTo(
      van.performance.engineForce * 1.07,
    );
  });
});

describe('shipped cars', () => {
  it('pass the checks, and broken ones do not', () => {
    expect(checkCarSetups(setups)).toEqual([]);
    const problems = (change: (setup: CarSetup) => void): string => {
      const broken = structuredClone(vanSetup);
      change(broken);
      return checkCarSetups(new Map([['van', broken]])).join('\n');
    };
    expect(problems((s) => (s.parts[0]!.requires = { turbo: 1 }))).toMatch(/requires itself/);
    expect(problems((s) => (s.parts[0]!.conflicts = ['nitro']))).toMatch(/unknown "nitro"/);
    expect(problems((s) => (s.parts[1]!.requires = { intake: 9 }))).toMatch(/has fewer/);
    expect(problems((s) => s.tiers.pop())).toMatch(/names fewer/);
    expect(problems((s) => (s.vehicle = 'bus'))).toMatch(/file name/);
  });

  it.each([...setups])('%s: the vehicle exists and everything has a text', (id, setup) => {
    expect(vehicles.has(id)).toBe(true);
    const keys = [...setup.tiers, ...setup.parts.flatMap((part) => [part.nameKey, part.textKey])];
    for (const language of [fr, mg]) {
      for (const key of keys) {
        const text = key
          .split('.')
          .slice(1)
          .reduce<unknown>((node, name) => (node as Record<string, unknown>)?.[name], language);
        expect(text, key).toBeTypeOf('string');
      }
    }
  });

  it.each([...setups])('%s stays fair at the highest levels (design notes 1.8)', (id, setup) => {
    const base = vehicles.get(id) as VehicleSpec;
    const stock = stats(base);
    const owned = Object.fromEntries(setup.parts.map((part) => [part.id, part.levels.length]));
    // Every way to settle the conflicts
    const pairs = setup.parts.flatMap((part) => part.conflicts.map((other) => [part.id, other]));
    for (let choice = 0; choice < 2 ** pairs.length; choice++) {
      const dropped = pairs.map((pair, i) => pair[(choice >> i) & 1]!);
      let parts: VehicleParts = { owned, fitted: [] };
      // Fitted by the rules, again until parts that need a later one are in too
      for (let pass = 0; pass < setup.parts.length; pass++) {
        for (const { id: partId } of setup.parts) {
          if (dropped.includes(partId)) continue;
          const next = applyPartRequest(setup, parts, { action: 'fit', partId });
          if (typeof next !== 'string') parts = next;
        }
      }
      const best = stats(specWithParts(base, setup, parts));
      expect(best.topSpeedKmh).toBeLessThanOrEqual(stock.topSpeedKmh * 1.35);
      expect(best.topSpeedKmh).toBeLessThan(WIRE_MAX_KMH);
      expect(best.secondsTo100).toBeGreaterThan(stock.secondsTo100 * 0.65);
    }
  });

  it('van: every level of a main engine part raises the top speed', () => {
    for (const id of ['intake', 'exhaust', 'engine-map', 'injection', 'turbo', 'pistons']) {
      const speeds = vanSetup.parts
        .find((part) => part.id === id)!
        .levels.map((level) => level.effects.maxSpeedKmh ?? 0);
      expect(speeds[0], id).toBeGreaterThan(1);
      expect(
        [...speeds].sort((a, b) => a - b),
        id,
      ).toEqual(speeds);
      expect(new Set(speeds).size, id).toBe(speeds.length);
    }
  });

  /** Drives the real physics: seconds from 0 to 100 km/h, then meters back down to a stop,
   * then the speed reached after 40 s of full pedal. */
  function drive(spec: VehicleSpec) {
    const world = createPhysicsWorld(cfg.physics);
    world.timestep = STEP;
    world.createCollider(RAPIER.ColliderDesc.cuboid(500, 0.5, 4000).setTranslation(0, -0.5, 0));
    const spawn = { position: { x: 0, y: 1, z: 0 }, quaternion: yawQuat(0) };
    // Tuned while standing, like at the garage
    const body = createVehicleBody(world, van, spawn, cfg);
    const idle: VehicleControls = { steer: 0, throttle: 0, brake: 0, handbrake: false };
    const step = (controls: VehicleControls): void => {
      body.step(controls, STEP);
      world.step();
    };
    for (let i = 0; i < 60; i++) step(idle);
    body.setSpec(spec);
    for (let i = 0; i < 60; i++) step(idle);
    let seconds = 0;
    while (body.speedKmh() < 100 && seconds < 30) {
      step({ ...idle, throttle: 1 });
      seconds += STEP;
    }
    const from = body.pose().position.z;
    for (let t = 0; body.speedKmh() > 3 && t < 30; t += STEP) step({ ...idle, brake: 1 });
    const meters = body.pose().position.z - from;
    const mass = body.chassis.mass();
    for (let t = 0; t < 40; t += STEP) step({ ...idle, throttle: 1 });
    const topKmh = body.speedKmh();
    world.free();
    return { seconds, meters, mass, topKmh };
  }

  it('drive as the shop says, stock and tuned', () => {
    const tuned = buy(
      vanSetup,
      ...TURBO,
      'turbo:3',
      'brakes:3',
      'light-seats:2',
      'highway-gears:3',
    );
    for (const spec of [van, specWithParts(van, vanSetup, tuned)]) {
      const real = drive(spec);
      const shown = stats(spec);
      expect(real.mass).toBeCloseTo(shown.massKg, 0);
      expect(Math.abs(real.seconds - shown.secondsTo100)).toBeLessThan(0.3);
      expect(Math.abs(real.meters - shown.brakingMeters)).toBeLessThan(2);
      expect(real.topKmh).toBeGreaterThan(shown.topSpeedKmh * 0.95);
      expect(real.topKmh).toBeLessThan(shown.topSpeedKmh * 1.01);
    }
  });
});
