// Economy and day cycle (M9), client part: reports the game clock and the local player's wallet
// that the server syncs into the world room (gameClockChanged, walletChanged), for the HUD (M13)
// and anything that follows the time of day. Shows nothing itself.
import { timeConfig } from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { createSyncedEconomy, type SyncedEconomy } from './organisms/synced-economy.ts';

let synced: SyncedEconomy | undefined;

export default defineClientModule({
  id: 'economy',
  dependsOn: ['networking'],
  init(context) {
    synced = createSyncedEconomy({
      events: context.events,
      time: context.config.get(timeConfig),
      now: () => performance.now(),
    });
  },
  frame() {
    synced?.frame();
  },
  dispose() {
    synced?.dispose();
    synced = undefined;
  },
});
