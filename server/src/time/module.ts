// Day cycle (M9), server part: runs the world clock, announces each phase change (service,
// night) with dayPhaseChanged, and syncs the clock to every world room as one whole number of
// seconds (clients compute the time of day from it). Design notes 1.5.
import { t, type SchemaType } from '@colyseus/schema';
import {
  CLOCK_STATE_FIELD,
  ClockState,
  dayPhaseChanged,
  MS_PER_SECOND,
  timeConfig,
} from '@taxibe/shared';
import { defineServerModule, type ServerModule } from '../core/index.ts';
import { worldFeatureRegistered } from '../networking/index.ts';
import { createPhaseAnnouncer } from './phase-announcer.ts';
import { createWorldClock, type WorldClock } from './world-clock.ts';

export interface TimeModuleOptions {
  /** Time source (tests and sandboxes fast-forward). Defaults to Date.now. */
  readonly now?: () => number;
  /** Called once the clock exists (sandboxes). */
  readonly onClock?: (clock: WorldClock) => void;
}

export function createTimeModule(options: TimeModuleOptions = {}): ServerModule {
  let ticker: ReturnType<typeof setInterval> | undefined;
  let check: (() => void) | undefined;

  return defineServerModule({
    id: 'time',
    dependsOn: ['networking'],
    init(context) {
      const config = context.config.get(timeConfig);
      const clock = createWorldClock(config, options.now ?? Date.now);
      options.onClock?.(clock);

      context.events.emit(worldFeatureRegistered, {
        id: 'time',
        stateFields: { [CLOCK_STATE_FIELD]: t.ref(ClockState) },
        create(room) {
          // A ref field starts empty: give it its object
          const state = ((room.state[CLOCK_STATE_FIELD] as
            SchemaType<typeof ClockState> | undefined) ??= new ClockState());
          return {
            step() {
              // Whole seconds: one small change per second on the wire
              state.worldSeconds = Math.floor(clock.seconds());
            },
          };
        },
      });

      const announcer = createPhaseAnnouncer((day, phase) => {
        context.logger.info(`Day ${day}: ${phase}`);
        context.events.emit(dayPhaseChanged, { day, phase });
      });
      check = () => announcer.check(clock.read());
    },
    start() {
      check?.();
      // The clock's resolution is one second (the synced value is whole seconds)
      ticker = setInterval(() => check?.(), MS_PER_SECOND);
    },
    stop() {
      if (ticker) clearInterval(ticker);
      ticker = undefined;
    },
  });
}

export default createTimeModule();
