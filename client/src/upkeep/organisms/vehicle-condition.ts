// Organism: the player's vehicle condition (fuel, tyres, brakes, engine heat; design notes 1.8).
// Offline it runs the shared rules from the telemetry, lowered by the equipped skills; online the
// server runs them and this reads the synced state (rule 16). Either way the vehicle drives as
// its condition lets it (playerVehicleTuned: the parts' spec times the condition), and the
// dashboard lights and gauges follow (vehicleConditionChanged). Stopped in the fuel station
// circle the player can fill up (fuelStationChanged, refuelRequested); in the garage, repair
// (repairRequested). Online the server checks the place and takes the money; offline it is free
// (there is no money offline, like parts).
//   tune(parts spec) / vehicleTelemetry / garageChanged / roomJoined / skillsChanged /
//   cityOpened / refuelRequested / repairRequested / messageFromServer                → in
//   playerVehicleTuned / vehicleConditionChanged / fuelStationChanged / serviceRefused /
//   messageToServer                                                                    → out
import {
  cityOpened,
  CONDITION_STATE_FIELD,
  createDoorWatch,
  fuelStationChanged,
  messageFromServer,
  messageToServer,
  parseServiceRefusal,
  REPAIR_KINDS,
  refuel,
  refuelQuote,
  refuelRequested,
  repair,
  repairPrice,
  repairRequested,
  serviceRefused,
  UPKEEP_MESSAGES,
  conditionFactors,
  conditionWarnings,
  connectionStatusChanged,
  freshCondition,
  garageChanged,
  PERFECT,
  playerVehicleTuned,
  readCondition,
  roomJoined,
  sameFactors,
  skillsChanged,
  skillsViewRequested,
  specWithCondition,
  stepCondition,
  vehicleConditionChanged,
  vehicleTelemetry,
  type CityConfig,
  type ConditionConfig,
  type DoorWatch,
  type ConditionFactors,
  type ConditionSavings,
  type ConditionState,
  type EventBus,
  type VehicleCondition,
  type VehicleSpec,
  type VehicleTelemetry,
} from '@taxibe/shared';

interface ConditionRoomState {
  readonly [CONDITION_STATE_FIELD]?: { get(sessionId: string): ConditionState | undefined };
}

export interface VehicleConditionWatch {
  /** The vehicle with its parts; the condition is added before it drives. */
  tune(spec: VehicleSpec): void;
  /** Call once per rendered frame. */
  frame(frameSeconds: number): void;
  dispose(): void;
}

const KMH_PER_MS = 3.6;

export function createVehicleCondition(
  events: EventBus,
  cfg: ConditionConfig,
  doors: CityConfig['testCity']['doors'],
): VehicleConditionWatch {
  let condition: VehicleCondition = freshCondition(cfg);
  let factors: ConditionFactors = PERFECT;
  let parts: VehicleSpec | undefined;
  let telemetry: VehicleTelemetry | undefined;
  let room: { readonly sessionId: string; readonly state: ConditionRoomState } | undefined;
  let savings: ConditionSavings = {};
  let inGarage = false;
  let untilView = 0;
  let station: DoorWatch | undefined;
  /** Shows the new numbers at once after a service. */
  const viewNow = (): void => {
    untilView = 0;
  };

  const retune = (): void => {
    if (parts) events.emit(playerVehicleTuned, { spec: specWithCondition(parts, factors) });
  };
  const setFactors = (next: ConditionFactors): void => {
    if (sameFactors(next, factors)) return;
    factors = next;
    retune();
  };

  const offs = [
    events.on(vehicleTelemetry, (next) => {
      telemetry = next;
      const change = station?.update(next.position, next.speedKmh);
      if (change) events.emit(fuelStationChanged, change === 'entered');
    }),
    events.on(cityOpened, ({ layout }) => {
      station = createDoorWatch(layout.places.fuelStation.door, doors);
    }),
    events.on(refuelRequested, () => {
      if (room) events.emit(messageToServer, { type: UPKEEP_MESSAGES.refuel, payload: {} });
      else if (!station?.inside) events.emit(serviceRefused, { reason: 'notAtStation' });
      else if (refuelQuote(condition, cfg).liters <= 0) {
        events.emit(serviceRefused, { reason: 'nothingToDo' });
      } else {
        refuel(condition, cfg);
        viewNow();
      }
    }),
    events.on(repairRequested, ({ kind }) => {
      if (room) events.emit(messageToServer, { type: UPKEEP_MESSAGES.repair, payload: { kind } });
      else if (!inGarage) events.emit(serviceRefused, { reason: 'notInGarage' });
      else if (repairPrice(condition, kind, cfg) <= 0) {
        events.emit(serviceRefused, { reason: 'nothingToDo' });
      } else {
        repair(condition, kind, cfg);
        viewNow();
      }
    }),
    events.on(messageFromServer, ({ type, payload }) => {
      if (type !== UPKEEP_MESSAGES.serviceRefused) return;
      const reason = parseServiceRefusal(payload);
      if (reason) events.emit(serviceRefused, { reason });
    }),
    events.on(garageChanged, (inside) => (inGarage = inside)),
    events.on(roomJoined, (joined) => {
      room = { sessionId: joined.sessionId, state: joined.state as ConditionRoomState };
    }),
    events.on(connectionStatusChanged, ({ status }) => {
      if (status === 'offline' || status === 'failed') room = undefined;
    }),
    events.on(skillsChanged, ({ totals }) => {
      savings = Object.fromEntries(totals.map(({ stat, value }) => [stat, value]));
    }),
  ];
  events.emit(skillsViewRequested, undefined);

  return {
    tune(spec) {
      parts = spec;
      retune();
    },
    frame(frameSeconds) {
      const synced = room?.state[CONDITION_STATE_FIELD]?.get(room.sessionId);
      if (synced) {
        const read = readCondition(synced, cfg.fuel.tankLiters);
        condition = read.condition;
        setFactors(read.factors);
      } else if (!room) {
        // Parked inside the garage: nothing wears
        if (telemetry && !inGarage) {
          stepCondition(
            condition,
            {
              dtSeconds: frameSeconds,
              speedMs: telemetry.speedKmh / KMH_PER_MS,
              throttle: telemetry.load,
              brake: telemetry.brake,
              slip: telemetry.skid,
            },
            cfg,
            savings,
          );
        }
        setFactors(conditionFactors(condition, cfg));
      }
      untilView -= frameSeconds;
      if (untilView > 0) return;
      untilView = 1 / cfg.uiStepsPerSecond;
      events.emit(vehicleConditionChanged, {
        fuel: condition.fuelLiters / cfg.fuel.tankLiters,
        tyreWear: condition.tyreWear,
        brakeWear: condition.brakeWear,
        engineC: condition.engineC,
        normalC: cfg.engine.normalC,
        warnC: cfg.engine.warnC,
        limpC: cfg.engine.limpC,
        warnings: conditionWarnings(condition, cfg),
        refuel: refuelQuote(condition, cfg),
        repairs: Object.fromEntries(
          REPAIR_KINDS.map((kind) => [kind, repairPrice(condition, kind, cfg)]),
        ) as Record<(typeof REPAIR_KINDS)[number], number>,
        free: room === undefined,
      });
    },
    dispose() {
      for (const off of offs) off();
    },
  };
}
