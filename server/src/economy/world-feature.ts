// The economy in the world room: who each player is (their account), the distance they drive
// (capped, so resets and respawns don't count), fares collected on boarding until the receveur
// does it by hand (M8), and each player's wallet synced to the room.
import { MapSchema, t } from '@colyseus/schema';
import {
  passengerBoarded,
  passengerFarePaid,
  playerAccount,
  WALLETS_STATE_FIELD,
  WalletState,
  type EconomyConfig,
  type EventBus,
  type Logger,
} from '@taxibe/shared';
import type { WorldFeature } from '../networking/index.ts';
import type { Economy } from './economy.ts';

const METERS_PER_HECTOMETER = 100;

export interface EconomyFeatureDependencies {
  readonly config: EconomyConfig;
  readonly economy: Economy;
  readonly events: EventBus;
  readonly logger: Logger;
}

export function createEconomyFeature(deps: EconomyFeatureDependencies): WorldFeature {
  const { config, economy, events } = deps;

  return {
    id: 'economy',
    stateFields: { [WALLETS_STATE_FIELD]: t.map(WalletState) },
    create(room) {
      const wallets = room.state[WALLETS_STATE_FIELD] as MapSchema<WalletState>;
      const last = new Map<string, { x: number; z: number }>();
      const accountOf = (sessionId: string): string | undefined => {
        const player = room.players.get(sessionId);
        return player ? playerAccount(player.name) : undefined;
      };

      const offBoarded = events.on(passengerBoarded, (boarded) => {
        if (boarded.roomId !== room.roomId || !config.standInFareCollection) return;
        const account = accountOf(boarded.busId);
        if (!account) return;
        void economy.earnFare(account, boarded.fare, boarded.passengerId).then(() =>
          events.emit(passengerFarePaid, {
            roomId: room.roomId,
            passengerId: boarded.passengerId,
          }),
        );
      });

      return {
        step(dtSeconds) {
          const limit = config.maxCountedSpeedMetersPerSecond * dtSeconds;
          for (const [sessionId, player] of room.players) {
            const account = playerAccount(player.name);
            const before = last.get(sessionId);
            if (before) {
              const moved = Math.hypot(player.x - before.x, player.z - before.z);
              if (moved <= limit) economy.addDistance(account, moved);
            }
            last.set(sessionId, { x: player.x, z: player.z });

            // Wallet: only changed values are sent
            const day = economy.account(account);
            let wallet = wallets.get(sessionId);
            if (!wallet) wallets.set(sessionId, (wallet = new WalletState()));
            wallet.balance = day?.balance ?? 0;
            wallet.earnedToday = day?.earnedToday ?? 0;
            wallet.faresToday = day?.faresToday ?? 0;
            wallet.hectometersToday = Math.floor((day?.metersToday ?? 0) / METERS_PER_HECTOMETER);
            wallet.settledDay = day?.lastSettlement?.day ?? 0;
            wallet.settledFuel = day?.lastSettlement?.fuel ?? 0;
            wallet.settledVersement = day?.lastSettlement?.versement ?? 0;
          }
        },
        playerLeft(sessionId) {
          last.delete(sessionId);
          wallets.delete(sessionId);
        },
        dispose() {
          offBoarded();
        },
      };
    },
  };
}
