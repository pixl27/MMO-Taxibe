// Economy sandbox: connects to the local game server and shows the synced clock and this
// player's wallet as the events report them.
// Open with `pnpm dev:client`, then /src/economy/sandbox/index.html. Developer text only.
import {
  connectionStatusChanged,
  connectRequested,
  disconnectRequested,
  gameClockChanged,
  walletChanged,
} from '@taxibe/shared';
import { defineClientModule, startClient, type ClientContext } from '../../core/index.ts';
import { createNetworkingModule } from '../../networking/module.ts';
import economyModule from '../module.ts';

const METERS_PER_KM = 1000;
const MINUTES_PER_SECOND = 1 / 60;
let context: ClientContext | undefined;

const show = (id: string, text: string) => {
  (document.getElementById(id) as HTMLElement).textContent = text;
};
const ar = (amount: number) => `${amount.toLocaleString('fr-FR')} Ar`;
const two = (n: number) => String(n).padStart(2, '0');

const sandbox = defineClientModule({
  id: 'sandbox',
  init(ctx) {
    context = ctx;
    ctx.events.on(connectionStatusChanged, (s) => {
      const text = ctx.i18n.t(`networking.status.${s.status}`);
      show('status', s.reasonKey ? `${text}: ${ctx.i18n.t(s.reasonKey)}` : text);
    });
    ctx.events.on(gameClockChanged, (c) =>
      show(
        'clock',
        `Day ${c.day}, ${two(c.hour)}:${two(c.minute)} (${c.phase}, ` +
          `${Math.ceil(c.phaseSecondsLeft * MINUTES_PER_SECOND)} real min left)`,
      ),
    );
    ctx.events.on(walletChanged, (w) => {
      show('balance', ar(w.balance));
      show(
        'today',
        `${w.faresToday} fares, ${ar(w.earnedToday)}, ${(w.metersToday / METERS_PER_KM).toFixed(1)} km`,
      );
      show(
        'settlement',
        w.lastSettlement
          ? `Day ${w.lastSettlement.day}: fuel ${ar(w.lastSettlement.fuel)}, versement ${ar(w.lastSettlement.versement)}`
          : '-',
      );
    });
  },
});

await startClient({
  root: document.getElementById('app') as HTMLElement,
  modules: [createNetworkingModule(), economyModule, sandbox],
});

document.getElementById('connect')?.addEventListener('click', () => {
  const name = (document.getElementById('name') as HTMLInputElement).value;
  context?.events.emit(connectRequested, { name });
});
document
  .getElementById('leave')
  ?.addEventListener('click', () => context?.events.emit(disconnectRequested, {}));
