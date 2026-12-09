import { describe, expect, it } from 'vitest';
import type { DrivingConfig } from '@taxibe/shared';
import drivingJson from '../../../../shared/config/client/driving.json';
import { keyBindings } from '../atoms/keyboard.ts';
import { createDriveInput } from './drive-input.ts';

describe('drive input', () => {
  it('merges keyboard and touch: held until every source releases', () => {
    const input = createDriveInput();
    input.set('key:KeyW', 'forward', true);
    input.set('touch', 'forward', true);
    input.set('key:KeyW', 'forward', false);
    expect(input.held('forward')).toBe(true);
    input.set('touch', 'forward', false);
    expect(input.held('forward')).toBe(false);
  });

  it('steers left positive, right negative, both cancel', () => {
    const input = createDriveInput();
    input.set('a', 'left', true);
    expect(input.steer()).toBe(1);
    input.set('b', 'right', true);
    expect(input.steer()).toBe(0);
    input.set('a', 'left', false);
    expect(input.steer()).toBe(-1);
  });

  it('reports a press once', () => {
    const input = createDriveInput();
    input.set('a', 'camera', true);
    expect(input.consumePress('camera')).toBe(true);
    expect(input.consumePress('camera')).toBe(false);
  });

  it('clears everything when focus is lost', () => {
    const input = createDriveInput();
    input.set('a', 'forward', true);
    input.clear();
    expect(input.held('forward')).toBe(false);
  });
});

describe('key bindings', () => {
  it('maps every configured key to its action', () => {
    const bindings = keyBindings((drivingJson as DrivingConfig).keyboard);
    expect(bindings.get('KeyW')).toBe('forward');
    expect(bindings.get('ArrowLeft')).toBe('left');
    expect(bindings.get('Space')).toBe('handbrake');
  });
});
