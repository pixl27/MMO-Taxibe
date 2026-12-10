// Organism: the driving HUD. Follows the player's vehicle through events.
import { vehicleSpawned, vehicleTelemetry, type EventBus, type Translator } from '@taxibe/shared';
import { el } from '../atoms/element.ts';
import { createSpeedometer } from '../molecules/speedometer.ts';

export interface Hud {
  readonly element: HTMLElement;
  dispose(): void;
}

export function createHud(events: EventBus, i18n: Translator): Hud {
  const element = el('div', 'hud');
  const speedometer = createSpeedometer(i18n);
  element.append(speedometer.element);
  element.hidden = true;
  const offSpawned = events.on(vehicleSpawned, ({ nameKey, maxSpeedKmh }) => {
    speedometer.setVehicle(i18n.t(nameKey), maxSpeedKmh);
    element.hidden = false;
  });
  const offTelemetry = events.on(vehicleTelemetry, ({ speedKmh }) =>
    speedometer.setSpeed(speedKmh),
  );
  return {
    element,
    dispose() {
      offSpawned();
      offTelemetry();
    },
  };
}
