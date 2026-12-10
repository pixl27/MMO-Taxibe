import { describe, expect, it } from 'vitest';
import { cleanPlayerName, parseJoinOptions } from './join.ts';
import { MoveInput, PlayerState } from './state.ts';
import { applyMoveInput } from './test-mover.ts';

const rules = { minLength: 2, maxLength: 8 };
const mover = { speedMetersPerSecond: 10, turnRadiansPerSecond: 2 };

describe('player names', () => {
  it('trims and collapses spaces', () => {
    expect(cleanPlayerName('  Rabe   Koto ', { minLength: 2, maxLength: 16 })).toBe('Rabe Koto');
  });

  it('enforces the length range, counting characters not bytes', () => {
    expect(cleanPlayerName('a', rules)).toBeUndefined();
    expect(cleanPlayerName('abcdefghi', rules)).toBeUndefined();
    expect(cleanPlayerName('Ñañaña', rules)).toBe('Ñañaña');
  });

  it('rejects control characters, bidi overrides and non-strings', () => {
    expect(cleanPlayerName('ab\u0000c', rules)).toBeUndefined();
    expect(cleanPlayerName('ab‮cd', rules)).toBeUndefined();
    expect(cleanPlayerName(42, rules)).toBeUndefined();
  });

  it('parses join options and ignores extra fields', () => {
    expect(parseJoinOptions({ name: 'Soa', admin: true }, rules)).toEqual({ name: 'Soa' });
    expect(parseJoinOptions(null, rules)).toBeUndefined();
    expect(parseJoinOptions({ name: '' }, rules)).toBeUndefined();
  });
});

describe('test mover', () => {
  it('drives forward along the heading and turns with steering', () => {
    const pose = { x: 0, z: 0, heading: 0 };
    applyMoveInput(pose, { throttle: 1, steer: 0 }, 0.5, mover);
    expect(pose.z).toBeCloseTo(5);
    expect(pose.x).toBeCloseTo(0);
    applyMoveInput(pose, { throttle: 0, steer: 1 }, 0.25, mover);
    expect(pose.heading).toBeCloseTo(0.5);
  });

  it('clamps axes and treats NaN as zero, so bad input never poisons the position', () => {
    const pose = { x: 0, z: 0, heading: 0 };
    applyMoveInput(pose, { throttle: 5, steer: Number.NaN }, 1, mover);
    expect(pose).toEqual({ x: 0, z: 10, heading: 0 });
  });
});

describe('wire state', () => {
  // Bug found in the sandbox: fields without a default were never sent and arrived as null,
  // so positions became NaN and nothing was drawn.
  it('starts every field at a default value', () => {
    const player = new PlayerState();
    expect([player.x, player.z, player.heading, player.name, player.connected]).toEqual([
      0,
      0,
      0,
      '',
      true,
    ]);
    const input = new MoveInput();
    expect([input.throttle, input.steer]).toEqual([0, 0]);
  });

  // The wire format itself bounds inputs: a cheating client cannot even express a throttle
  // above full or NaN (the room's sanitize step is a second layer on top).
  it('keeps input axes within -1..1 and never NaN', () => {
    const input = new MoveInput();
    input.throttle = 50;
    input.steer = Number.NaN;
    expect(input.throttle).toBe(1);
    expect(Number.isNaN(input.steer)).toBe(false);
    expect(Math.abs(input.steer)).toBeLessThanOrEqual(1);
    input.steer = -7;
    expect(input.steer).toBe(-1);
  });
});
