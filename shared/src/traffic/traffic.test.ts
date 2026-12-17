// Signs stand where the streets need them, lights never show green to both streets, and each
// offense is found once, and only when it happened.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CityStreets } from '../city/index.ts';
import type { TrafficConfig } from './config.schema.ts';
import { lightColor, stepLights, type LightState } from './lights.ts';
import { parseOffenseNotice } from './messages.ts';
import { createOffenseWatch, type Offense } from './offenses.ts';
import {
  generateTrafficSigns,
  placeOnStreets,
  type Junction,
  type SignKind,
  type TrafficSigns,
} from './signs.ts';

const cfg = JSON.parse(
  readFileSync(new URL('../../config/client/traffic.json', import.meta.url), 'utf8'),
) as TrafficConfig;
const streets: CityStreets = { xs: [0, 60, 120, 180], zs: [0, 60, 120, 180], width: 12 };
const signs = generateTrafficSigns(streets, 'test', cfg);

describe('generateTrafficSigns', () => {
  it('gives the same signs for the same seed', () => {
    expect(generateTrafficSigns(streets, 'test', cfg)).toEqual(signs);
  });

  it('never signs a bend, and at a T stops only the street that ends', () => {
    const all = { ...cfg, signs: { ...cfg.signs, stopChance: 1 } };
    const { junctions } = generateTrafficSigns(streets, 'test', all);
    expect(junctions[0]![0]!.control).toBe('none');
    expect(junctions[3]![3]!.control).toBe('none');
    expect(junctions[0]![1]).toMatchObject({ control: 'stop', axis: 'x' });
    expect(junctions[1]![3]).toMatchObject({ control: 'stop', axis: 'z' });
  });

  it('puts every sign on the right-hand sidewalk, before the crossing', () => {
    expect(signs.approaches.length).toBeGreaterThan(0);
    for (const { position, line, junction, direction } of signs.approaches) {
      const [dx, dz] = direction;
      const place = placeOnStreets(signs, line[0], line[1], dx, dz)!;
      expect(place.junction).toBe(junction);
      expect(place.right).toBeCloseTo(streets.width / 4);
      const right = (position[0] - line[0]) * -dz + (position[1] - line[1]) * dx;
      expect(place.right + right).toBeGreaterThan(streets.width / 2);
    }
  });
});

describe('traffic lights', () => {
  it('cycle, and one street is always red', () => {
    const junction: Junction = { x: 0, z: 0, control: 'light', axis: 'x' };
    const state: LightState = { phase: 0, elapsed: 0 };
    const seen: string[] = [];
    const { greenSeconds, orangeSeconds } = cfg.lights;
    for (const seconds of [greenSeconds, orangeSeconds, greenSeconds, orangeSeconds]) {
      seen.push(
        `${lightColor(junction, 'x', state.phase)}/${lightColor(junction, 'z', state.phase)}`,
      );
      stepLights(state, seconds, cfg.lights);
    }
    expect(seen).toEqual(['green/red', 'orange/red', 'red/green', 'red/orange']);
    expect(state.phase).toBe(0);
  });
});

/** The same streets with one kind of control at every crossing. */
const everywhere = (control: SignKind | 'none'): TrafficSigns => ({
  ...signs,
  junctions: signs.junctions.map((column) =>
    column.map((junction) => ({ ...junction, control, axis: 'x' as const })),
  ),
});

const DT = 0.05;
const KMH = 3.6;
/** Drives along +X on the street z = 60, from x = 70 over the crossing at x = 120. */
function drive(o: {
  control: SignKind | 'none';
  kmh: number;
  phase?: number;
  elapsed?: number;
  /** Stands still for a second here. */
  stopAt?: number;
  z?: number;
  to?: number;
}): Offense[] {
  const watch = createOffenseWatch(everywhere(o.control), cfg);
  const lights: LightState = {
    phase: o.phase ?? 0,
    elapsed: o.elapsed ?? cfg.lights.greenSeconds / 2,
  };
  const found: Offense[] = [];
  const z = o.z ?? 63;
  let waited = false;
  for (let x = 70; x < (o.to ?? 130); x += (o.kmh / KMH) * DT) {
    if (o.stopAt !== undefined && !waited && x >= o.stopAt) {
      waited = true;
      for (let t = 0; t < 1; t += DT) found.push(...watch.step(DT, { x, z, vx: 0, vz: 0 }, lights));
    }
    found.push(...watch.step(DT, { x, z, vx: o.kmh / KMH, vz: 0 }, lights));
  }
  return found;
}

describe('createOffenseWatch', () => {
  it('finds nothing on a lawful drive', () => {
    expect(drive({ control: 'none', kmh: 45 })).toEqual([]);
    expect(drive({ control: 'light', kmh: 45, phase: 0 })).toEqual([]);
    expect(drive({ control: 'light', kmh: 45, phase: 1 })).toEqual([]);
  });

  it('finds a red light once, but not right after it turned red', () => {
    expect(drive({ control: 'light', kmh: 40, phase: 2 })).toEqual(['redLight']);
    expect(drive({ control: 'light', kmh: 40, phase: 2, elapsed: 0.1 })).toEqual([]);
  });

  it('wants a full stop close before the line of a stop sign', () => {
    expect(drive({ control: 'stop', kmh: 10 })).toEqual(['stopSign']);
    expect(drive({ control: 'stop', kmh: 30, stopAt: 108 })).toEqual([]);
    expect(drive({ control: 'stop', kmh: 30, stopAt: 80 })).toEqual(['stopSign']); // too early
  });

  it('finds speeding only after a while, and not again at once', () => {
    expect(drive({ control: 'none', kmh: 54 })).toEqual([]); // within the tolerance
    expect(drive({ control: 'none', kmh: 80, to: 100 })).toEqual([]); // too short
    expect(drive({ control: 'none', kmh: 80, to: 180 })).toEqual(['speeding']);
  });

  it('finds driving on the left', () => {
    expect(drive({ control: 'none', kmh: 30, z: 57, to: 110 })).toEqual(['wrongWay']);
    expect(drive({ control: 'none', kmh: 30, z: 59.6, to: 110 })).toEqual([]); // on the line
  });

  it('ignores a respawn over a stop line and the road outside the city', () => {
    const watch = createOffenseWatch(everywhere('stop'), cfg);
    const lights = { phase: 0, elapsed: 0 };
    const at = (x: number) => ({ x, z: 63, vx: 8, vz: 0 });
    expect(watch.step(DT, at(80), lights)).toEqual([]);
    expect(watch.step(DT, at(118), lights)).toEqual([]);
    for (let x = 3000; x < 3500; x += 2) {
      expect(watch.step(DT, { x, z: 63, vx: 40, vz: 0 }, lights)).toEqual([]);
    }
  });
});

it('reads only well-formed offense notices', () => {
  expect(parseOffenseNotice({ offense: 'redLight', fineAriary: 3000 })).toBeDefined();
  expect(parseOffenseNotice({ offense: 'flying', fineAriary: 1 })).toBeUndefined();
  expect(parseOffenseNotice({ offense: 'redLight', fineAriary: '3' })).toBeUndefined();
  expect(parseOffenseNotice(null)).toBeUndefined();
});
