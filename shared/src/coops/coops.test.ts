import { describe, expect, it } from 'vitest';
import type { Cooperative } from './data.schema.ts';
import { checkCoopsData } from './data.schema.ts';
import {
  activeMission,
  cancelMission,
  coopHouseView,
  createCoopState,
  finishLoop,
  joinCoop,
  leaveCoop,
  missionView,
  takeMission,
} from './membership.ts';

const mission = (id: string, loops: number) => ({
  id,
  variantId: '0-mena',
  loops,
  titleKey: `coops.${id}.title`,
  textKey: `coops.${id}.text`,
});
const coops: Cooperative[] = [
  { id: 'a', nameKey: 'coops.a', missions: [mission('one', 1), mission('two', 2)] },
  { id: 'b', nameKey: 'coops.b', missions: [mission('other', 1)] },
];

describe('cooperative membership', () => {
  it('joins one cooperative at a time, a known one only', () => {
    const state = createCoopState();
    expect(joinCoop(state, coops, 'nope')).toBe(false);
    expect(joinCoop(state, coops, 'a')).toBe(true);
    expect(joinCoop(state, coops, 'b')).toBe(false);
    expect(state.memberOf).toBe('a');
  });

  it("takes only its own cooperative's missions, one at a time", () => {
    const state = createCoopState();
    expect(takeMission(state, coops, 'one')).toBeUndefined(); // in no cooperative yet
    joinCoop(state, coops, 'a');
    expect(takeMission(state, coops, 'other')).toBeUndefined();
    expect(takeMission(state, coops, 'two')?.id).toBe('two');
    expect(takeMission(state, coops, 'one')).toBeUndefined();
    expect(activeMission(state, coops)?.id).toBe('two');
  });

  it('counts loops and completes the mission after the last one', () => {
    const state = createCoopState('a');
    expect(finishLoop(state, coops)).toBe('none');
    takeMission(state, coops, 'two');
    expect(finishLoop(state, coops)).toBe('progress');
    expect(missionView(state, coops)).toMatchObject({ loopsDone: 1, loops: 2, completed: false });
    expect(finishLoop(state, coops)).toBe('completed');
    expect(state.mission).toBeNull();
    expect(missionView(state, coops)).toBeNull();
  });

  it('drops the mission on cancel and on leaving', () => {
    const state = createCoopState('a');
    takeMission(state, coops, 'one');
    cancelMission(state);
    expect(state.mission).toBeNull();
    takeMission(state, coops, 'one');
    leaveCoop(state);
    expect(state).toEqual(createCoopState());
  });

  it('shows the cooperatives, then the missions of the one joined', () => {
    const state = createCoopState();
    expect(coopHouseView(state, coops)).toEqual({
      coops: [
        { id: 'a', nameKey: 'coops.a' },
        { id: 'b', nameKey: 'coops.b' },
      ],
      memberOf: null,
      missions: [],
      activeMission: null,
    });
    joinCoop(state, coops, 'b');
    takeMission(state, coops, 'other');
    const view = coopHouseView(state, coops);
    expect(view.missions.map((m) => m.id)).toEqual(['other']);
    expect(view.activeMission).toBe('other');
  });

  it('checks file names and mission ids across files', () => {
    const files = new Map<string, unknown>([
      ['a', coops[0]],
      ['c', { ...coops[1], missions: [mission('one', 1)] }],
    ]);
    expect(checkCoopsData(files)).toEqual([
      'c.json: id "b" must match the file name',
      'c.json: mission "one" repeats',
    ]);
  });
});
