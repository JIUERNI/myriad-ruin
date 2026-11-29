import { getLocale, t } from '../../i18n';
import type {
  MapFactionSummaryDTO,
  MapLocationSummaryDTO,
  MapViewDTO,
} from '../screens/types';
import {
  FACTION_META_MAP,
  LOCATION_META_MAP,
  adaptCard,
  asRecord,
  asRecordArray,
  asStringArray,
  bi,
  toNum,
  toStr,
  translateFactionName,
  translateLocationLabel,
  translatePhase,
  translateRankTierName,
  translateStance,
  translateWorldStage,
} from './shared';

export interface AdaptMapViewInput {
  map: Record<string, unknown>;
  hand: Record<string, unknown>[];
  rules: Record<string, number>;
  factions: Record<string, Record<string, unknown>>;
  month?: Record<string, unknown>;
}

const FACTION_ORDER = ['yiti', 'jiulv', 'data_sanctum', 'nantianmen'] as const;

function computeRealmName(attrs: Record<string, unknown>): string {
  const maxAttr = Math.max(
    toNum(attrs.physique, 0),
    toNum(attrs.intelligence, 0),
    toNum(attrs.immortal_art, 0),
    toNum(attrs.reputation, 0),
  );
  if (maxAttr >= 30) return bi('元婴', 'Nascent Soul');
  if (maxAttr >= 20) return bi('金丹', 'Golden Core');
  if (maxAttr >= 10) return bi('筑基', 'Foundation');
  return bi('炼气', 'Qi Refining');
}

export function adaptMapView(input: AdaptMapViewInput): MapViewDTO {
  const { map, hand, rules, factions, month } = input;
  const attrs = asRecord(map.attributes);
  const exposure = asRecord(map.exposure);
  const interest = asRecord(map.interest);
  const objective = asRecord(map.monthly_objective);
  const erosion = asRecord(map.erosion);

  const cards = hand.map((raw) => adaptCard(raw));
  const darkCount = cards.filter((c) => c.cardType === 'dark').length;

  const locations: MapLocationSummaryDTO[] = asRecordArray(map.locations).map((loc, idx) => {
    const locationId = toStr(loc.location_id);
    const meta = LOCATION_META_MAP[locationId];
    const slots = asRecordArray(loc.slots);
    const occupiedCount = slots.filter((s) => asStringArray(s.occupied_by).length > 0).length;
    return {
      locationId,
      label: translateLocationLabel(locationId, toStr(loc.label_key)),
      unlocked: loc.unlocked === true,
      occupiedCount,
      totalSlots: slots.length,
      questMark: toStr(loc.quest_mark),
      tag: loc.unlocked === true ? t(meta?.tag ?? '') : t('未解锁'),
      x: meta?.x ?? 0.35 + ((idx % 3) * 0.15),
      y: meta?.y ?? 0.3 + (Math.floor(idx / 3) * 0.22),
    };
  });

  const mapFactionsById: Record<string, Record<string, unknown>> = {};
  for (const item of asRecordArray(map.factions)) {
    const id = toStr(item.faction_id);
    if (id.length > 0) mapFactionsById[id] = item;
  }

  const factionSummaries: MapFactionSummaryDTO[] = FACTION_ORDER.map((factionId) => {
    const meta = FACTION_META_MAP[factionId]!;
    const detail = asRecord(factions[factionId]);
    const summary = asRecord(mapFactionsById[factionId]);
    const unlocked = detail.unlocked === true || summary.unlocked === true;
    const faceUp = asRecord(detail.face_up);
    const rawFaceUpTitle = toStr(faceUp.display_name, toStr(faceUp.title_key));
    const faceUpTitle =
      rawFaceUpTitle.length > 0
        ? hasCardTitleOrKey(rawFaceUpTitle)
        : undefined;

    return {
      factionId: meta.factionId,
      name: translateFactionName(factionId),
      anonymousLabel: t(meta.anonymousKey),
      unlocked,
      collapsed: detail.collapsed === true || summary.collapsed === true,
      power: toNum(detail.power, toNum(summary.power, 50)),
      pollution: toNum(detail.pollution, toNum(summary.pollution, 0)),
      alert: toNum(detail.alert, 0),
      stance: translateStance(toStr(detail.stance, toStr(summary.stance, 'neutral'))),
      rankName: unlocked
        ? translateRankTierName(toStr(detail.rank_tier_id, 'white'), toStr(detail.rank_name))
        : t('未解锁'),
      faceUpTitle,
      corner: meta.corner,
    };
  });

  const objectiveParams = asRecord(objective.i18n_params);
  const fillParams = (text: string): string =>
    text.replace(/\{(\w+)\}/g, (_m, k: string) => toStr(objectiveParams[k], toStr(objectiveParams[k])));

  const objectiveTitle =
    toStr(objective.i18n_title_key).length > 0
      ? fillParams(t(toStr(objective.i18n_title_key)))
      : toStr(objective.title);
  const objectiveDesc =
    toStr(objective.i18n_desc_key).length > 0
      ? fillParams(t(toStr(objective.i18n_desc_key)))
      : toStr(objective.description);
  const monthlyObjective =
    objectiveTitle.length > 0
      ? objectiveDesc.length > 0
        ? `${objectiveTitle}${getLocale() === 'en' ? ': ' : '：'}${objectiveDesc}`
        : objectiveTitle
      : bi('审时度势，完成本月部署', 'Assess the situation and complete monthly actions');

  const canEndMonth =
    month !== undefined && 'can_end' in month
      ? month.can_end === true
      : toStr(map.phase) === 'placement';

  return {
    month: toNum(map.month, 1),
    phase: translatePhase(toStr(map.phase)),
    worldStage: translateWorldStage(toStr(map.world_stage, 'early')),
    realmName: toStr(map.realm_name) || computeRealmName(attrs),
    actionBudget: toNum(map.action_budget, 0),
    actionBudgetMax: toNum(rules.action_budget_per_month, 3),
    money: toNum(map.money, 0),
    clues: toNum(map.clue_count, toNum(asRecord(map.resources).clues, 0)),
    darkCount,
    darkLimit: toNum(rules.dark_hand_limit, 3),
    attributes: {
      physique: toNum(attrs.physique, 0),
      intellect: toNum(attrs.intelligence, 0),
      sorcery: toNum(attrs.immortal_art, 0),
      prestige: toNum(attrs.reputation, 0),
    },
    sanity: toNum(map.sanity, 0),
    sanityMax: toNum(map.sanity_max, 10),
    erosion: toNum(erosion.level, toNum(erosion.total, 0)),
    erosionMax: toNum(erosion.max, 5),
    exposure: toNum(exposure.total, toNum(exposure.value, 0)),
    exposureMax: toNum(rules.exposure_danger_threshold, 90),
    momentum: toNum(map.momentum, 50),
    interestDue: toNum(interest.amount, toNum(rules.interest_amount, 15)),
    monthlyObjective,
    canEndMonth,
    locations,
    factions: factionSummaries,
    hand: cards,
  };
}

function hasCardTitleOrKey(raw: string): string {
  const translated = t(raw);
  return translated !== raw ? translated : raw;
}
