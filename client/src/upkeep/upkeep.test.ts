// The client's parts shop: free to try offline, owned by the server online.
import {
  connectionStatusChanged,
  createEventBus,
  messageFromServer,
  messageToServer,
  partRefused,
  partRequested,
  partsShopChanged,
  playerVehicleTuned,
  roomJoined,
  UPKEEP_MESSAGES,
  walletChanged,
  vehicleSpawned,
  type PartsShopView,
  type VehicleSpec,
} from '@taxibe/shared';
import { describe, expect, it } from 'vitest';
import vanJson from '../../../shared/data/vehicles/van.json' with { type: 'json' };
import { carSetup } from './atoms/part-data.ts';
import { createPartsShop } from './organisms/parts-shop.ts';

const van = vanJson as unknown as VehicleSpec;
const stats = (spec: VehicleSpec) => ({
  topSpeedKmh: spec.performance.maxSpeedKmh,
  secondsTo100: 0,
  brakingMeters: 0,
  corneringG: 0,
  massKg: spec.performance.mass,
});

function setup() {
  const events = createEventBus();
  const shop = createPartsShop({ events, setupOf: carSetup, baseSpec: () => van, stats });
  const seen = {
    view: undefined as PartsShopView | undefined,
    spec: undefined as VehicleSpec | undefined,
    refused: [] as string[],
    sent: [] as unknown[],
  };
  events.on(partsShopChanged, (view) => (seen.view = view));
  events.on(playerVehicleTuned, ({ spec }) => (seen.spec = spec));
  events.on(partRefused, ({ reason }) => seen.refused.push(reason));
  events.on(messageToServer, (message) => seen.sent.push(message));
  const spawn = { vehicleId: 'van', nameKey: van.nameKey, maxSpeedKmh: 150, redlineRpm: 4300 };
  events.emit(vehicleSpawned, spawn);
  shop.frame();
  const state = (id: string) => seen.view!.parts.find((part) => part.id === id)!.state;
  return { events, shop, seen, state };
}

describe('parts shop on the client', () => {
  it('offline: parts are free to try, by the same rules', () => {
    const { events, shop, seen, state } = setup();
    expect(seen.view!.balance).toBeUndefined();
    events.emit(partRequested, { action: 'buy', partId: 'light-seats', level: 1 });
    events.emit(partRequested, { action: 'buy', partId: 'turbo', level: 1 });
    shop.frame();
    expect(state('light-seats')).toBe('fitted');
    expect(seen.spec!.performance.mass).toBeLessThan(van.performance.mass);
    expect(seen.refused).toEqual(['locked']);
    expect(seen.sent).toEqual([]);
  });

  it('online: asks the server, and only what it syncs counts', () => {
    const { events, shop, seen, state } = setup();
    events.emit(partRequested, { action: 'buy', partId: 'light-seats', level: 1 });
    const parts = { owned: '', fitted: '' };
    events.emit(roomJoined, {
      sessionId: 'me',
      state: { vehicleParts: new Map([['me', parts]]) },
    });
    events.emit(walletChanged, { balance: 40_000, earnedToday: 0, faresToday: 0, metersToday: 0 });
    shop.frame();
    // The offline try does not follow online
    expect(state('light-seats')).toBe('available');
    expect(seen.view!.balance).toBe(40_000);
    expect(seen.spec).toEqual(van);

    const request = { action: 'buy', partId: 'intake', level: 1 } as const;
    events.emit(partRequested, request);
    shop.frame();
    expect(seen.sent).toEqual([{ type: UPKEEP_MESSAGES.part, payload: request }]);
    expect(state('intake')).toBe('available');
    parts.owned = 'intake:1';
    parts.fitted = 'intake';
    shop.frame();
    expect(state('intake')).toBe('fitted');

    const refusal = { type: UPKEEP_MESSAGES.partRefused, payload: { reason: 'noMoney' } };
    events.emit(messageFromServer, refusal);
    expect(seen.refused).toEqual(['noMoney']);

    // Back offline: the offline try is there again
    events.emit(connectionStatusChanged, { status: 'offline' });
    shop.frame();
    expect(state('intake')).toBe('available');
    expect(state('light-seats')).toBe('fitted');
  });
});
