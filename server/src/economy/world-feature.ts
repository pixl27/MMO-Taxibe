// The economy in the world room: the distance each bus drives (capped, so resets and respawns
// don't count), fares as passengers pay (passengerPaid, whoever collected them), refunds when a
// bus is emptied (passengerRefunded), fuel bought at the station (fuelPurchaseRequested), traffic fines (fineCharged), who crews each bus today (crewMemberJoined), and each
// player's wallet synced to the room.
import { MapSchema, t } from '@colyseus/schema';
import {
  busAccount,
  crewMemberJoined,
  fineCharged,
  fuelPurchaseRequested,
  passengerPaid,
  passengerRefunded,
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

      const offPaid = events.on(passengerPaid, (paid) => {
        if (paid.roomId !== room.roomId || paid.busId === '') return;
        void economy.earnFare(busAccount(paid.busId), paid.fare, paid.passengerId);
      });
      const offRefunded = events.on(passengerRefunded, (refund) => {
        if (refund.roomId !== room.roomId) return;
        void economy.refundFare(busAccount(refund.busId), refund.fare, refund.passengerId);
      });
      const offFuel = events.on(fuelPurchaseRequested, ({ roomId, bus, amount, ref, done }) => {
        if (roomId !== room.roomId) return;
        economy.buyFuel(bus, amount, ref).then(
          () => done('paid'),
          () => done('failed'),
        );
      });
      const offFines = events.on(fineCharged, ({ roomId, bus, amount, ref }) => {
        if (roomId === room.roomId) void economy.chargeFine(bus, amount, ref);
      });
      const offCrew = events.on(crewMemberJoined, (member) => {
        if (member.roomId !== room.roomId) return;
        economy.addCrew(busAccount(member.busId), playerAccount(member.name));
      });

      return {
        step(dtSeconds) {
          const limit = config.maxCountedSpeedMetersPerSecond * dtSeconds;
          for (const [sessionId, player] of room.players) {
            // A bus is its driver's vehicle (its id is the driver's session id)
            if (player.hasVehicle) {
              const before = last.get(sessionId);
              if (before) {
                const moved = Math.hypot(player.x - before.x, player.z - before.z);
                if (moved <= limit) economy.addDistance(busAccount(sessionId), moved);
              }
              last.set(sessionId, { x: player.x, z: player.z });
            }

            // Wallet: only changed values are sent
            const busId = player.hasVehicle ? sessionId : player.ridesWith;
            const today = busId === '' ? undefined : economy.bus(busAccount(busId));
            const money = economy.player(playerAccount(player.name));
            let wallet = wallets.get(sessionId);
            if (!wallet) wallets.set(sessionId, (wallet = new WalletState()));
            wallet.balance = money?.balance ?? 0;
            wallet.earnedToday = today?.earnedToday ?? 0;
            wallet.faresToday = today?.faresToday ?? 0;
            wallet.hectometersToday = Math.floor((today?.metersToday ?? 0) / METERS_PER_HECTOMETER);
            wallet.settledDay = money?.lastSettlement?.day ?? 0;
            wallet.settledFuel = money?.lastSettlement?.fuel ?? 0;
            wallet.settledFines = money?.lastSettlement?.fines ?? 0;
            wallet.settledVersement = money?.lastSettlement?.versement ?? 0;
            wallet.settledShare = money?.lastSettlement?.share ?? 0;
          }
        },
        playerLeft(sessionId) {
          last.delete(sessionId);
          wallets.delete(sessionId);
        },
        dispose() {
          offPaid();
          offRefunded();
          offCrew();
          offFuel();
          offFines();
        },
      };
    },
  };
}
