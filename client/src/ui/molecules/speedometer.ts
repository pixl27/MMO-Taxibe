// Molecule: current speed in big text, with the vehicle name and top speed under it.
import type { Translator } from '@taxibe/shared';
import { el } from '../atoms/element.ts';

export interface Speedometer {
  readonly element: HTMLElement;
  setVehicle(name: string, maxSpeedKmh: number): void;
  setSpeed(speedKmh: number): void;
}

export function createSpeedometer(i18n: Translator): Speedometer {
  const element = el('div', 'speedometer');
  const speed = el('div', 'speedometer__speed');
  const vehicle = el('div', 'speedometer__vehicle');
  element.append(speed, vehicle);
  let shown = -1;
  return {
    element,
    setVehicle(name, maxSpeedKmh) {
      vehicle.textContent = i18n.t('ui.vehicleLine', { name, max: Math.round(maxSpeedKmh) });
    },
    setSpeed(speedKmh) {
      const value = Math.round(Math.abs(speedKmh));
      if (value === shown) return; // touch the DOM only when the number changes
      shown = value;
      speed.textContent = i18n.t('ui.speed', { speed: value });
    },
  };
}
