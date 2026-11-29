import { describe, expect, it } from 'vitest';
import { adaptPersonDetail } from '../../src/ui/adapters/person_adapter';

const PERSON_ID = 'card.person.data_sanctum.wu_ming';

function emptyFaction() {
  return {
    faction_id: 'data_sanctum',
    personnel: [],
    person_quest_progress: [],
    can_advance_person_quest: false,
  };
}

describe('adaptPersonDetail · 派驻门槛（方案 A）', () => {
  it('手里没有这个人的卡时，不给可派驻实例', () => {
    const view = adaptPersonDetail({
      faction: emptyFaction(),
      personId: PERSON_ID,
      hand: [
        { instance_id: 'inst-action-1', definition_id: 'card.action.generic', type: 'action' },
      ],
    });
    expect(view.assignableCardInstanceId).toBeUndefined();
    expect(view.assigned).toBe(false);
    expect(view.canAdvance).toBe(false);
  });

  it('手里有同名人物卡时，给出该手牌实例', () => {
    const view = adaptPersonDetail({
      faction: emptyFaction(),
      personId: PERSON_ID,
      hand: [
        { instance_id: 'inst-action-1', definition_id: 'card.action.generic', type: 'action' },
        { instance_id: 'inst-chenjiu-9', definition_id: PERSON_ID, type: 'person' },
      ],
    });
    expect(view.assignableCardInstanceId).toBe('inst-chenjiu-9');
  });

  it('已派驻时按进度给出支线状态', () => {
    const faction = {
      ...emptyFaction(),
      personnel: [PERSON_ID],
      can_advance_person_quest: true,
      person_quest_progress: [
        { person_id: PERSON_ID, stage: 1, path_index: 0, alive: true, paths: { '0': 1 } },
      ],
    };
    const view = adaptPersonDetail({ faction, personId: PERSON_ID, hand: [] });
    expect(view.assigned).toBe(true);
    expect(view.canAdvance).toBe(true);
    expect(view.stage).toBe(1);
    expect(view.paths[0]?.done).toBe(1);
    expect(view.paths[0]?.state).toBe('ready');
    expect(view.paths[1]?.done).toBe(0);
    // 分路进度后，已派驻的人三条路都可各自推进
    expect(view.paths[1]?.ready).toBe(true);
  });
});
