import { describe, expect, it } from 'vitest';
import { PersonState } from '../../src/core/state/person_state';
import { PersonQuestService } from '../../src/core/rules/person/person_quest_service';
import { RunState } from '../../src/core/state/run_state';

const BRANCHES = [0, 1, 2].map((i) => ({
  path_index: i,
  name: `P${i}`,
  origin: 'none',
  craft: 'hand',
  target_faction: 'data_sanctum',
  attribute_deltas: {},
  monthly_resource: {},
  death_trigger: `d${i}`,
}));

describe('PersonState · 每条支线各自进度（v2）', () => {
  it('旧档迁移：selected_path + quest_stage 折算成 path_stages', () => {
    const state = PersonState.fromDictionary({
      people: {
        p1: { person_id: 'p1', alive: true, selected_path: 1, quest_stage: 2, path_branches: [] },
      },
    });
    const entry = state.entry('p1');
    expect((entry.path_stages as Record<string, number>)['1']).toBe(2);
    expect(state.stageOf('p1', 1)).toBe(2);
    expect(state.stageOf('p1', 0)).toBe(0);
  });

  it('两条路可以各自推进，互不影响', () => {
    const state = new PersonState();
    state.add('p1', 'card.person.data_sanctum.wu_ming', { path_branches: BRANCHES });
    state.advanceQuest('p1', 0);
    state.advanceQuest('p1', 1);
    state.advanceQuest('p1', 1);
    expect(state.stageOf('p1', 0)).toBe(1);
    expect(state.stageOf('p1', 1)).toBe(2);
    expect(state.stageOf('p1', 2)).toBe(0);
  });
});

describe('PersonQuestService · 分路推进', () => {
  it('推进指定路，路不同进度不同；满 3 折才结该路，别的路仍可推', () => {
    const run = new RunState();
    const personId = 'card.person.data_sanctum.wu_ming';
    run.persons.add(personId, personId, { path_branches: BRANCHES });
    run.persons.assign(personId, 'data_sanctum');
    const service = new PersonQuestService(run);

    service.advance(personId, 2);
    service.advance(personId, 0);
    expect(run.persons.stageOf(personId, 2)).toBe(1);
    expect(run.persons.stageOf(personId, 0)).toBe(1);
    expect(run.persons.stageOf(personId, 1)).toBe(0);

    service.advance(personId, 2);
    service.advance(personId, 2);
    expect(run.persons.stageOf(personId, 2)).toBe(3);

    const full = service.canAdvance(personId, 2);
    expect(full.ok).toBe(false);
    expect(full.reason).toBe('quest_completed');

    expect(service.canAdvance(personId, 1).ok).toBe(true);
  });
});
