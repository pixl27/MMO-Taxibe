// Organism: paid service for the van's condition. `station` is the popup at the fuel station
// (shown while the van stands in its circle): fill the tank for the quoted price. `repairs` is the
// list in the full-screen garage: tyres, brakes and engine with their wear and repair price. Both
// show the server's refusals (serviceRefused). Prices come from vehicleConditionChanged; offline
// the service is free.
import {
  REPAIR_KINDS,
  fuelStationChanged,
  refuelRequested,
  repairRequested,
  serviceRefused,
  vehicleConditionChanged,
  type ConditionView,
  type EventBus,
  type RepairKind,
  type Translator,
} from '@taxibe/shared';
import { el } from '../atoms/element.ts';

export interface ServicePanel {
  /** The fuel station popup, for the city layer. */
  readonly station: HTMLElement;
  /** The repairs list, to put inside the garage screen. */
  readonly repairs: HTMLElement;
  dispose(): void;
}

const PERCENT = 100;

export function createServicePanel(events: EventBus, i18n: Translator): ServicePanel {
  const button = (className: string, onClick: () => void): HTMLButtonElement => {
    const node = el('button', className);
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
  };
  const price = (view: ConditionView, amount: number): string =>
    view.free ? i18n.t('ui.service.free') : i18n.t('ui.garage.ariary', { amount });

  const station = el('div', 'service-station');
  station.hidden = true;
  const fill = button('service__button', () => events.emit(refuelRequested, {}));
  const stationNote = el('div', 'service__note');
  station.append(el('div', 'service__title', i18n.t('ui.service.stationTitle')), fill, stationNote);

  const repairs = el('div', 'service-repairs');
  const garageNote = el('div', 'service__note');
  const rows = new Map<
    RepairKind,
    { readonly wear: HTMLElement; readonly act: HTMLButtonElement }
  >();
  repairs.append(el('div', 'service__title', i18n.t('ui.service.repairsTitle')));
  for (const kind of REPAIR_KINDS) {
    const row = el('div', 'service-repairs__row');
    const wear = el('span', 'service-repairs__wear');
    const act = button('service__button', () => events.emit(repairRequested, { kind }));
    row.append(el('span', 'service-repairs__name', i18n.t(`ui.service.kinds.${kind}`)), wear, act);
    rows.set(kind, { wear, act });
    repairs.append(row);
  }
  repairs.append(garageNote);

  const render = (view: ConditionView): void => {
    const { liters } = view.refuel;
    fill.disabled = liters <= 0;
    fill.textContent =
      liters <= 0
        ? i18n.t('ui.service.full')
        : i18n.t('ui.service.fill', {
            liters: Math.ceil(liters),
            price: price(view, view.refuel.price),
          });
    const damage: Record<RepairKind, string> = {
      tyres: `${Math.round(view.tyreWear * PERCENT)} %`,
      brakes: `${Math.round(view.brakeWear * PERCENT)} %`,
      engine: `${Math.round(view.engineC)} °C`,
    };
    for (const [kind, { wear, act }] of rows) {
      const cost = view.repairs[kind];
      wear.textContent = damage[kind];
      act.disabled = cost <= 0;
      act.textContent =
        cost <= 0
          ? i18n.t('ui.service.ok')
          : i18n.t('ui.service.repair', { price: price(view, cost) });
    }
  };

  const offs = [
    events.on(vehicleConditionChanged, render),
    events.on(fuelStationChanged, (at) => {
      station.hidden = !at;
      stationNote.textContent = '';
    }),
    events.on(serviceRefused, ({ reason }) => {
      const text = i18n.t(`ui.service.refused.${reason}`);
      stationNote.textContent = text;
      garageNote.textContent = text;
    }),
    events.on(refuelRequested, () => (stationNote.textContent = '')),
    events.on(repairRequested, () => (garageNote.textContent = '')),
  ];
  return {
    station,
    repairs,
    dispose() {
      for (const off of offs) off();
    },
  };
}
