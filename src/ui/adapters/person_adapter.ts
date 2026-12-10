import { gameData } from '../../data';
import { t, td } from '../../i18n';
import type {
  PersonDetailViewDTO,
  PersonPathDTO,
  PersonPathStepDTO,
  PersonnelEntryDTO,
} from '../screens/types';
import { FACTION_META_MAP, asRecord, asRecordArray, asStringArray, toNum, toStr } from './shared';

export interface AdaptPersonDetailInput {
  faction: Record<string, unknown>;
  personId: string;
  hand?: Record<string, unknown>[];
}

export function adaptPersonDetail(input: AdaptPersonDetailInput): PersonDetailViewDTO {
  const { faction, personId, hand = [] } = input;
  const factionId = toStr(faction.faction_id, 'yiti');
  const meta = FACTION_META_MAP[factionId] ?? FACTION_META_MAP.yiti!;
  const def = gameData.cardsById.get(personId);
  const metaObj = def ? asRecord(def.metadata) : {};
  const profile = def ? asRecord(def.type_profile) : {};

  const progress = asRecordArray(faction.person_quest_progress).find(
    (p) => toStr(p.person_id) === personId,
  );
  const stage = progress ? toNum(progress.stage, 0) : 0;
  const pathStages = progress ? asRecord(progress.paths) : {};
  const rawPathIndex = progress ? toNum(progress.path_index, -1) : -1;
  // 还没择路但已有进度时，把第一条路当作进行中的那条，界面才不至于全是「未解锁」
  const pathIndex = rawPathIndex >= 0 ? rawPathIndex : stage > 0 ? 0 : -1;

  const rawPaths = asStringArray(metaObj.paths);
  const branches = asRecordArray(profile.path_branches);
  const paths: PersonPathDTO[] = branches.map((branch, i) => {
    const name = toStr(branch.name, rawPaths[i] ?? '');
    const steps: PersonPathStepDTO[] = asRecordArray(branch.steps).map((step) => ({
      stage: toNum(step.stage, 0),
      text: td(toStr(step.text)),
    }));
    const done = Math.min(toNum(pathStages[String(i)], 0), 3);
    const assigned = progress !== undefined;
    const ready = assigned && done < 3;
    return {
      index: toNum(branch.path_index, i),
      name: td(name),
      subtitle: steps[0]?.text ?? '',
      deathTrigger: t(toStr(branch.death_trigger)),
      steps,
      done,
      ready,
      state: done >= 3 ? 'done' : ready ? 'ready' : 'locked',
    };
  });

  const rawName = toStr(metaObj.display_name, t('派驻人物'));
  // 方案 A：只有手里真有这个人的卡，才能派驻
  const assignable = hand.find((raw) => {
    const defId = toStr(raw.definition_id, toStr(raw.id));
    return defId === personId;
  });
  const assignableCardInstanceId = assignable
    ? toStr(assignable.instance_id, toStr(assignable.instanceId, personId))
    : undefined;

  return {
    factionId: meta.factionId,
    factionName: t(meta.nameKey),
    personId,
    name: td(rawName),
    identity: td(toStr(metaObj.display_text)),
    demand: td(toStr(asRecord(profile.demand).description)),
    alive: progress ? progress.alive !== false : true,
    assigned: progress !== undefined,
    assignableCardInstanceId,
    stage,
    maxStage: 3,
    pathIndex,
    paths,
    roster: buildOwnedRoster(faction, hand),
    portraitCardId: personId,
    sealChar: rawName.slice(0, 1),
    canAdvance: faction.can_advance_person_quest === true && Math.min(stage, 3) < 3,
    advanceCost: t('1 行动牌 + 1 钱'),
  };
}

/**
 * 人物录：只收录「已获得」的人 ——
 * 手里有他的卡，或他已经派驻在某势力（person_quest_progress 里有记录）。
 * 没拿到的人不显示，避免玩家以为可以直接推进。
 */
function buildOwnedRoster(
  faction: Record<string, unknown>,
  hand: Record<string, unknown>[],
): PersonnelEntryDTO[] {
  const owned = new Set<string>();
  for (const raw of hand) {
    const defId = toStr(raw.definition_id, toStr(raw.id));
    if (gameData.cardsById.get(defId)?.type === 'person') {
      owned.add(defId);
    }
  }
  for (const p of asRecordArray(faction.person_quest_progress)) {
    const id = toStr(p.person_id);
    if (id.length > 0) owned.add(id);
  }

  const order = ['yiti', 'jiulv', 'data_sanctum', 'nantianmen'];
  const entries: PersonnelEntryDTO[] = [];
  for (const factionId of order) {
    for (const [cardId, def] of gameData.cardsById) {
      if (def.type !== 'person') continue;
      if (!cardId.includes(`.${factionId}.`)) continue;
      if (!owned.has(cardId)) continue;
      const metaObj = asRecord(def.metadata);
      const profile = asRecord(def.type_profile);
      const rawName = toStr(metaObj.display_name, t('派驻人物'));
      const paths = asRecordArray(profile.path_branches)
        .map((b) => toStr(b.name))
        .filter((p) => p.length > 0)
        .map((p) => t(p));
      entries.push({
        id: cardId,
        name: td(rawName),
        role: t(toStr(metaObj.display_text)),
        status: 'available',
        portraitCardId: cardId,
        factionId: (FACTION_META_MAP[factionId]?.factionId ?? 'neutral') as
          | 'yiti'
          | 'jiulv'
          | 'data_sanctum'
          | 'nantianmen'
          | 'neutral',
        paths,
        pathIndex: 0,
        demand: td(toStr(asRecord(profile.demand).description)),
      });
    }
  }
  return entries;
}
