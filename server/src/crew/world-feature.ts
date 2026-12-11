// Crews in the world room (M8, design notes 1.20): a driver gets a bus of their own (its id is
// the driver's session id); a player in any other registered role joins without a vehicle and
// takes the free seat of their role in a bus (`takeSeat`), riding along with it. A bus collects
// fares on boarding unless a connected crew member whose role collects by hand is aboard.
// Disconnects (design notes 1.6, MVP: no AI crew member yet): a dropped driver's bus stops and
// takes no new riders; if they are not back within the grace period, the bus is emptied (paid
// riders refunded). A driver who leaves for good takes their bus away, emptied the same way.
import { MapSchema, t } from '@colyseus/schema';
import {
  busEmptied,
  BUSES_STATE_FIELD,
  BusState,
  CREW_MESSAGES,
  crewMemberJoined,
  crewMemberLeft,
  DRIVER_ROLE,
  parseCrewChoice,
  parseTakeSeat,
  passengerBoarded,
  passengerFarePaid,
  pullOverCommand,
  type CrewRoleDefinition,
  type CrewServerConfig,
  type CrewRoleId,
  type EventBus,
  type PlayerState,
} from '@taxibe/shared';
import type { WorldFeature } from '../networking/index.ts';

export interface CrewFeatureDependencies {
  /** Roles by id: the driver plus those registered by other modules. Read at each join. */
  readonly roles: ReadonlyMap<CrewRoleId, CrewRoleDefinition>;
  readonly config: CrewServerConfig;
  readonly events: EventBus;
}

export function createCrewFeature(deps: CrewFeatureDependencies): WorldFeature {
  const { roles, events, config } = deps;
  const roleOfChoice = (raw: unknown): CrewRoleId | undefined => {
    const choice = parseCrewChoice(raw);
    return choice && roles.has(choice.role) ? choice.role : undefined;
  };

  return {
    id: 'crew',
    stateFields: { [BUSES_STATE_FIELD]: t.map(BusState) },
    refusesJoin: (join) => roleOfChoice(join.crew) === undefined,
    create(room) {
      const buses = room.state[BUSES_STATE_FIELD] as MapSchema<BusState>;
      /** Each player's role (seated or not), and name (for the events after they left). */
      const roleOf = new Map<string, CrewRoleId>();
      const nameOf = new Map<string, string>();
      /** Seconds each bus's driver has been dropped, and the buses already emptied meanwhile. */
      const driverAway = new Map<string, number>();
      const emptied = new Set<string>();
      const { roomId } = room;

      const player = (sessionId: string): PlayerState | undefined =>
        room.players.get(sessionId) as PlayerState | undefined;

      // A dropped fare collector doesn't count: the bus collects on boarding until they are back
      const updateCollection = (bus: BusState): void => {
        let byHand = false;
        bus.crew.forEach((sessionId, role) => {
          if (roles.get(role)?.collectsFares && player(sessionId)?.connected !== false) {
            byHand = true;
          }
        });
        if (bus.collectsOnBoarding === byHand) bus.collectsOnBoarding = !byHand;
      };

      /** Every rider off this bus, paid ones refunded (once per time the driver is away). */
      const empty = (busId: string): void => {
        if (emptied.has(busId)) return;
        emptied.add(busId);
        events.emit(busEmptied, { roomId, busId });
      };

      const seatOf = (sessionId: string): { busId: string; role: CrewRoleId } | undefined => {
        for (const [busId, bus] of buses) {
          for (const [role, holder] of bus.crew) if (holder === sessionId) return { busId, role };
        }
        return undefined;
      };

      /** Frees a non-driver's seat; they stay in the game and can take another. */
      const unseat = (sessionId: string): void => {
        const seat = seatOf(sessionId);
        if (!seat || seat.role === DRIVER_ROLE) return;
        const bus = buses.get(seat.busId)!;
        bus.crew.delete(seat.role);
        updateCollection(bus);
        const rider = player(sessionId);
        if (rider) rider.ridesWith = '';
        const name = nameOf.get(sessionId) ?? rider?.name ?? '';
        events.emit(crewMemberLeft, { roomId, ...seat, sessionId, name });
      };

      const takeSeat = (sessionId: string, payload: unknown): void => {
        const request = parseTakeSeat(payload);
        const role = roleOf.get(sessionId);
        if (!request || !role || role === DRIVER_ROLE) return;
        const bus = buses.get(request.busId);
        if (!bus || bus.crew.has(role)) {
          room.send(sessionId, CREW_MESSAGES.seatRefused, { busId: request.busId });
          return;
        }
        unseat(sessionId);
        bus.crew.set(role, sessionId);
        updateCollection(bus);
        const rider = player(sessionId);
        if (!rider) return;
        rider.ridesWith = request.busId;
        events.emit(crewMemberJoined, {
          roomId,
          busId: request.busId,
          sessionId,
          name: rider.name,
          role,
        });
      };

      // A bus with nobody collecting by hand collects as passengers board (design notes 1.20)
      const offBoarded = events.on(passengerBoarded, (boarded) => {
        if (boarded.roomId !== roomId) return;
        if (buses.get(boarded.busId)?.collectsOnBoarding) {
          events.emit(passengerFarePaid, { roomId, passengerId: boarded.passengerId });
        }
      });

      return {
        playerJoining(sessionId, joining, join) {
          const role = roleOfChoice(join.crew) ?? DRIVER_ROLE;
          roleOf.set(sessionId, role);
          nameOf.set(sessionId, joining.name);
          if (role !== DRIVER_ROLE) {
            joining.hasVehicle = false;
            return;
          }
          const bus = new BusState();
          bus.vehicleId = config.busVehicleId;
          bus.crew.set(DRIVER_ROLE, sessionId);
          buses.set(sessionId, bus);
          events.emit(crewMemberJoined, {
            roomId,
            busId: sessionId,
            sessionId,
            name: joining.name,
            role,
          });
        },
        adjustCommands(commands) {
          // No AI driver yet (phase 3): a dropped driver's bus stops where it is
          for (const busId of buses.keys()) {
            const driver = player(busId);
            if (driver && !driver.connected) {
              commands.set(busId, pullOverCommand(driver, config.stopSpeedMetersPerSecond));
            }
          }
        },
        step(dtSeconds) {
          for (const [busId, bus] of buses) {
            updateCollection(bus);
            if (player(busId)?.connected !== false) {
              // Back in time (or never gone): the run goes on
              driverAway.delete(busId);
              emptied.delete(busId);
              continue;
            }
            const away = (driverAway.get(busId) ?? 0) + dtSeconds;
            driverAway.set(busId, away);
            if (away >= config.emptyBusGraceSeconds) empty(busId);
          }
        },
        messages: {
          [CREW_MESSAGES.takeSeat]: takeSeat,
          [CREW_MESSAGES.leaveSeat]: (sessionId) => unseat(sessionId),
        },
        playerLeft(sessionId) {
          const role = roleOf.get(sessionId);
          const name = nameOf.get(sessionId) ?? '';
          roleOf.delete(sessionId);
          nameOf.delete(sessionId);
          if (role !== DRIVER_ROLE) {
            unseat(sessionId);
            return;
          }
          // The driver's bus goes with them: everyone else aboard picks another bus
          const bus = buses.get(sessionId);
          if (!bus) return;
          empty(sessionId);
          driverAway.delete(sessionId);
          emptied.delete(sessionId);
          for (const holder of [...bus.crew.values()]) if (holder !== sessionId) unseat(holder);
          buses.delete(sessionId);
          events.emit(crewMemberLeft, {
            roomId,
            busId: sessionId,
            sessionId,
            name,
            role: DRIVER_ROLE,
          });
        },
        dispose() {
          offBoarded();
        },
      };
    },
  };
}
