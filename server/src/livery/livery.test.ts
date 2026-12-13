// Skins on the server: only known skins, only for a player's own vehicle, gone when they leave.
import { MapSchema } from '@colyseus/schema';
import {
  createLogger,
  createRng,
  LIVERIES_STATE_FIELD,
  LIVERY_MESSAGES,
  PlayerState,
  type LiveryState,
} from '@taxibe/shared';
import { loadModuleData } from '@taxibe/shared/node';
import { describe, expect, it } from 'vitest';
import { createLiveryFeature } from './world-feature.ts';

const skins = await loadModuleData('livery');
const logger = createLogger({ scope: 'test', level: 'error', sink: () => {} });

function setup() {
  const synced = new MapSchema<LiveryState>();
  const player = new PlayerState();
  player.name = 'Rabe';
  const feature = createLiveryFeature({ knownSkin: (id) => skins.has(id) }).create({
    roomId: 'room',
    state: { [LIVERIES_STATE_FIELD]: synced },
    players: new Map([['a', player]]),
    rng: createRng('test'),
    logger,
    send: () => {},
  });
  const choose = (payload: unknown): string | undefined => {
    feature.messages![LIVERY_MESSAGES.skin]!('a', payload);
    feature.step!(1 / 30);
    return synced.get('a')?.skin;
  };
  return { synced, player, feature, choose };
}

describe('skins on the server', () => {
  it('syncs a known skin and changes it', () => {
    const s = setup();
    const [first, second] = [...skins.keys()];
    expect(s.choose({ id: first })).toBe(first);
    expect(s.choose({ id: second })).toBe(second);
  });

  it('ignores unknown skins and garbage', () => {
    const s = setup();
    expect(s.choose({ id: 'gold-plated' })).toBeUndefined();
    expect(s.choose({ id: 3 })).toBeUndefined();
    expect(s.choose('stock')).toBeUndefined();
    expect(s.choose({ id: 'x'.repeat(65) })).toBeUndefined();
  });

  it("only paints the player's own vehicle, and forgets players who leave", () => {
    const s = setup();
    const [first] = [...skins.keys()];
    s.choose({ id: first });
    s.player.hasVehicle = false;
    s.feature.step!(1 / 30);
    expect(s.synced.has('a')).toBe(false);
    expect(s.choose({ id: first })).toBeUndefined();
    s.player.hasVehicle = true;
    s.choose({ id: first });
    s.feature.playerLeft!('a');
    expect(s.synced.has('a')).toBe(false);
  });
});
