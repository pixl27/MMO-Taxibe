// Organism: warning lights and small gauges beside the gauge cluster: fuel, engine temperature,
// tyre and brake wear, and the lights (fuel low, worn tyres, worn brakes, hot engine, engine
// fault, handbrake). Driven by vehicleConditionChanged (a few times per second) and the
// handbrake from vehicleTelemetry. Hidden while riding in someone else's bus, like the gauges.
import {
  ridingChanged,
  vehicleConditionChanged,
  vehicleTelemetry,
  type ConditionView,
  type ConditionWarning,
  type EventBus,
  type Translator,
} from '@taxibe/shared';
import { el } from '../atoms/element.ts';
import { warningIcon, type WarningIconId } from '../atoms/warning-icon.ts';

export interface VehicleLights {
  readonly element: HTMLElement;
  dispose(): void;
}

/** Red lights: the vehicle already drives worse (or will at once). */
const SERIOUS: ReadonlySet<WarningIconId> = new Set(['engine', 'engineHot']);
const LIGHTS: readonly WarningIconId[] = [
  'fuel',
  'engineHot',
  'tyres',
  'brakes',
  'engine',
  'handbrake',
];
const PERCENT = 100;

export function createVehicleLights(
  events: EventBus,
  i18n: Translator,
  touch: boolean,
): VehicleLights {
  const element = el('div', `vehicle-lights${touch ? ' vehicle-lights--touch' : ''}`);
  element.hidden = true;
  const row = el('div', 'vehicle-lights__row');
  const lights = new Map<WarningIconId, HTMLElement>();
  for (const id of LIGHTS) {
    const light = el('span', 'vehicle-lights__light');
    light.title = i18n.t(`ui.lights.${id}`);
    light.append(warningIcon(id));
    lights.set(id, light);
    row.append(light);
  }

  const bar = (key: string): { readonly fill: HTMLElement; readonly value: HTMLElement } => {
    const line = el('div', 'vehicle-lights__gauge');
    const track = el('span', 'vehicle-lights__track');
    const fill = el('span', 'vehicle-lights__fill');
    track.append(fill);
    const value = el('span', 'vehicle-lights__value');
    line.append(
      el('span', 'vehicle-lights__label', i18n.t(`ui.lights.gauges.${key}`)),
      track,
      value,
    );
    gauges.append(line);
    return { fill, value };
  };
  const gauges = el('div', 'vehicle-lights__gauges');
  const fuel = bar('fuel');
  const temp = bar('temp');
  const tyres = bar('tyres');
  const brakes = bar('brakes');
  element.append(row, gauges);

  const show = (
    gauge: { readonly fill: HTMLElement; readonly value: HTMLElement },
    share: number,
    text: string,
    level: 'ok' | 'warn' | 'bad',
  ): void => {
    gauge.fill.style.width = `${Math.round(Math.min(1, Math.max(0, share)) * PERCENT)}%`;
    gauge.fill.dataset['level'] = level;
    gauge.value.textContent = text;
  };
  const light = (id: WarningIconId, on: boolean): void => {
    const node = lights.get(id)!;
    node.classList.toggle('is-on', on);
    node.classList.toggle('is-serious', on && SERIOUS.has(id));
  };

  let riding = false;
  const render = (view: ConditionView): void => {
    const warn = new Set<ConditionWarning>(view.warnings);
    for (const id of ['fuel', 'tyres', 'brakes', 'engineHot', 'engine'] as const) {
      light(id, warn.has(id));
    }
    const pct = (v: number): string => `${Math.round(v * PERCENT)} %`;
    show(
      fuel,
      view.fuel,
      pct(view.fuel),
      warn.has('engine') ? 'bad' : warn.has('fuel') ? 'warn' : 'ok',
    );
    const span = view.limpC - view.normalC;
    show(
      temp,
      0.5 + (0.5 * (view.engineC - view.normalC)) / span,
      `${Math.round(view.engineC)} °C`,
      view.engineC >= view.limpC ? 'bad' : warn.has('engineHot') ? 'warn' : 'ok',
    );
    show(tyres, 1 - view.tyreWear, pct(1 - view.tyreWear), warn.has('tyres') ? 'warn' : 'ok');
    show(brakes, 1 - view.brakeWear, pct(1 - view.brakeWear), warn.has('brakes') ? 'warn' : 'ok');
  };

  const offs = [
    events.on(vehicleConditionChanged, (view) => {
      element.hidden = riding;
      render(view);
    }),
    events.on(vehicleTelemetry, ({ handbrake }) => light('handbrake', handbrake)),
    events.on(ridingChanged, (ride) => {
      riding = ride !== null;
      element.hidden = riding;
    }),
  ];
  return {
    element,
    dispose() {
      for (const off of offs) off();
    },
  };
}
