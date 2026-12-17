// Organism: the player's money and the game clock, top right while online. The bus's takings
// today (fares collected, whoever collected them) grow as passengers pay; they are shared by the
// crew at night, when the player's balance changes and the last settlement is shown.
import {
  connectionStatusChanged,
  gameClockChanged,
  walletChanged,
  type ClockReading,
  type EventBus,
  type Translator,
  type WalletView,
} from '@taxibe/shared';
import { el } from '../atoms/element.ts';

export interface WalletPanel {
  readonly element: HTMLElement;
  dispose(): void;
}

const pad = (value: number): string => String(value).padStart(2, '0');

export function createWalletPanel(events: EventBus, i18n: Translator): WalletPanel {
  const element = el('div', 'wallet-panel');
  const clock = el('div', 'wallet-panel__clock');
  const balance = el('div', 'wallet-panel__balance');
  const today = el('div', 'wallet-panel__line');
  const settled = el('div', 'wallet-panel__line');
  element.append(clock, balance, today, settled);
  element.hidden = true;
  clock.hidden = true;

  const ariary = (amount: number): string => amount.toLocaleString('fr-FR');

  const showClock = (reading: ClockReading): void => {
    clock.hidden = false;
    clock.textContent = i18n.t(reading.phase === 'night' ? 'ui.wallet.night' : 'ui.wallet.day', {
      day: reading.day,
      time: `${pad(reading.hour)}:${pad(reading.minute)}`,
    });
  };
  const showWallet = (wallet: WalletView): void => {
    element.hidden = false;
    balance.textContent = i18n.t('ui.wallet.balance', { amount: ariary(wallet.balance) });
    today.textContent = i18n.t('ui.wallet.today', {
      amount: ariary(wallet.earnedToday),
      fares: wallet.faresToday,
    });
    const last = wallet.lastSettlement;
    settled.hidden = !last;
    if (last)
      settled.textContent = i18n.t('ui.wallet.settled', {
        day: last.day,
        versement: ariary(last.versement),
        fuel: ariary(last.fuel),
        fines: ariary(last.fines),
        share: ariary(last.share),
      });
  };

  const offs = [
    events.on(gameClockChanged, showClock),
    events.on(walletChanged, showWallet),
    events.on(connectionStatusChanged, ({ status }) => {
      if (status === 'offline' || status === 'failed') element.hidden = true;
    }),
  ];
  return {
    element,
    dispose() {
      for (const off of offs) off();
    },
  };
}
