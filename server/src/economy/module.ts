// Economy (M9), server part: the ledger (in memory until accounts, M15), fares, distance, and
// the night settlement when the day cycle says night has started.
import {
  dayPhaseChanged,
  economyConfig,
  purchaseRequested,
  type LedgerStore,
} from '@taxibe/shared';
import { defineServerModule, type ServerModule } from '../core/index.ts';
import { worldFeatureRegistered } from '../networking/index.ts';
import { createEconomy, type Economy } from './economy.ts';
import { createMemoryLedger } from './memory-ledger.ts';
import { createEconomyFeature } from './world-feature.ts';

export interface EconomyModuleOptions {
  /** Defaults to a fresh in-memory ledger. */
  readonly ledger?: LedgerStore;
  /** Called once the economy exists (tests, sandboxes). */
  readonly onEconomy?: (economy: Economy) => void;
}

export function createEconomyModule(options: EconomyModuleOptions = {}): ServerModule {
  let economy: Economy | undefined;

  return defineServerModule({
    id: 'economy',
    dependsOn: ['networking'],
    init(context) {
      const config = context.config.get(economyConfig);
      const created = createEconomy({
        config,
        ledger: options.ledger ?? createMemoryLedger(),
        events: context.events,
        logger: context.logger,
      });
      economy = created;
      options.onEconomy?.(created);
      context.events.on(dayPhaseChanged, ({ day, phase }) => {
        if (phase === 'night') void created.settle(day);
        else created.startDay(day);
      });
      context.events.on(purchaseRequested, ({ account, amount, ref, done }) => {
        void created.spend(account, amount, ref).then(
          (paid) => done(paid ? 'paid' : 'noMoney'),
          () => done('failed'), // already logged by the ledger queue
        );
      });
      context.events.emit(
        worldFeatureRegistered,
        createEconomyFeature({
          config,
          economy: created,
          events: context.events,
          logger: context.logger,
        }),
      );
    },
    async stop() {
      await economy?.idle();
    },
  });
}

export default createEconomyModule();
