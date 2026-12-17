import { describe, expect, it } from 'vitest';
import { Box3 } from 'three';
import passengersJson from '../../../../shared/config/client/passengers.json' with { type: 'json' };
import type { PassengersConfig } from '@taxibe/shared';
import { headTop, PERSON_PARTS, personGeometry } from './person-geometry.ts';
import { personLook } from './person-look.ts';

const people = (passengersJson as PassengersConfig).people;

describe('stand-in people', () => {
  it('gives a passenger the same look every time, from the palettes', () => {
    const look = personLook('p42', people);
    expect(personLook('p42', people)).toEqual(look);
    expect(people.skinColors).toContain(look.skin);
    expect(people.shirtColors).toContain(look.shirt);
    expect(people.pantsColors).toContain(look.pants);
    const [low, high] = people.heightVariation;
    expect(look.scale).toBeGreaterThanOrEqual(low);
    expect(look.scale).toBeLessThanOrEqual(high);
    // Different people mostly look different
    const shirts = new Set(Array.from({ length: 40 }, (_, i) => personLook(`p${i}`, people).shirt));
    expect(shirts.size).toBeGreaterThan(3);
  });

  it('stands on its feet, head at the top, facing +Z, every vertex tagged with its part', () => {
    const geometry = personGeometry(people.body, 'standing');
    const bounds = new Box3().setFromBufferAttribute(geometry.getAttribute('position') as never);
    expect(bounds.min.y).toBeCloseTo(0);
    expect(bounds.max.y).toBeCloseTo(headTop(people.body, 'standing'));
    // The shoes stick out forward
    expect(bounds.max.z).toBeGreaterThan(-bounds.min.z);
    const parts = new Set(geometry.getAttribute('part').array);
    expect([...parts].sort()).toEqual(Object.values(PERSON_PARTS).sort());
  });

  it('sits on the origin with the legs forward and the feet down at the floor', () => {
    const geometry = personGeometry(people.body, 'seated');
    const bounds = new Box3().setFromBufferAttribute(geometry.getAttribute('position') as never);
    expect(bounds.min.y).toBeCloseTo(-people.body.seatToFloor);
    expect(bounds.max.y).toBeCloseTo(headTop(people.body, 'seated'));
    expect(bounds.max.z).toBeGreaterThan(people.body.thighLength);
  });
});
