// The circles that take the vehicle somewhere else: offered when stopped in one, then placed
// here (offline) or asked to the server (online).
import {
  createEventBus,
  messageToServer,
  TRAVEL_MESSAGE,
  travelOffered,
  travelRequested,
  vehicleTelemetry,
  type CityConfig,
  type CityPortal,
  type VehicleTelemetry,
} from '@taxibe/shared';
import { describe, expect, it } from 'vitest';
import cityJson from '../../../../shared/config/client/city.json' with { type: 'json' };
import { createTravel } from './travel.ts';

const { doors } = (cityJson as unknown as CityConfig).testCity;
const portal: CityPortal = {
  id: 'out',
  to: 'speedRoad',
  door: [10, 20],
  color: '#ffffff',
  arrival: { position: [3000, 1, 0], yaw: 0 },
};

function setup(online: boolean) {
  const events = createEventBus();
  const offered: unknown[] = [];
  const sent: unknown[] = [];
  const placed: unknown[] = [];
  events.on(travelOffered, ({ to }) => offered.push(to));
  events.on(messageToServer, (message) => sent.push(message));
  const stop = createTravel({
    events,
    portals: [portal],
    doors,
    place(arrival) {
      if (!online) placed.push(arrival);
      return !online;
    },
  });
  const at = (x: number, z: number, speedKmh: number) =>
    events.emit(vehicleTelemetry, { position: [x, 0, z], speedKmh } as unknown as VehicleTelemetry);
  return { events, offered, sent, placed, at, stop };
}

describe('travel circles', () => {
  it('offers the trip when stopped in the circle, and places the vehicle offline', () => {
    const s = setup(false);
    s.at(10, 20, 60);
    s.events.emit(travelRequested, {});
    expect(s.offered).toEqual([]);
    expect(s.placed).toEqual([]);
    s.at(10, 20, 0);
    expect(s.offered).toEqual(['speedRoad']);
    s.events.emit(travelRequested, {});
    expect(s.placed).toEqual([portal.arrival]);
    s.at(3000, 0, 0);
    expect(s.offered).toEqual(['speedRoad', undefined]);
    expect(s.sent).toEqual([]);
  });

  it('asks the server online', () => {
    const s = setup(true);
    s.at(10, 20, 0);
    s.events.emit(travelRequested, {});
    expect(s.sent).toEqual([{ type: TRAVEL_MESSAGE, payload: 'out' }]);
    s.stop();
    s.events.emit(travelRequested, {});
    expect(s.sent).toHaveLength(1);
  });
});
