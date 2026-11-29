import { getLocale, t } from '../../i18n';
import type { LocationDetailViewDTO, LocationSlotDTO } from '../screens/types';
import {
  LOCATION_META_MAP,
  adaptCard,
  asRecord,
  asRecordArray,
  asStringArray,
  bi,
  toNum,
  toStr,
  translateErrorOrReason,
  translateLocationLabel,
  translateResolutionTiming,
  translateSlotLabel,
} from './shared';

export interface AdaptLocationDetailInput {
  location: Record<string, unknown>;
  hand: Record<string, unknown>[];
  map: Record<string, unknown>;
  rules: Record<string, number>;
}


const ATTR_EN: Record<string, string> = {"体魄": "Physique", "智力": "Intellect", "仙术": "Arts", "声望": "Standing"};
const NOUN_EN: Record<string, string> = {"线索": "Clue", "人物": "Person", "假情报": "False Intel", "银钱": "Cash", "暴露": "Exposure", "理智": "Sanity", "声望": "Standing"};

function enCheckText(text: string): string {
  if (getLocale() !== 'en') return text;
  let out = text;
  out = out.replace(/检定：/, 'Check: ');
  out = out.replace(/奖惩：/, 'Rewards: ');
  out = out.replace(/（当前 (\d+)）/, ' (current $1)');
  for (const [zh, en] of Object.entries(ATTR_EN)) out = out.split(zh).join(en);
  for (const [zh, en] of Object.entries(NOUN_EN)) out = out.split(zh).join(en);
  out = out.replace(/成功：/g, 'Success: ').replace(/失败：/g, 'Failure: ');
  out = out.replace(/、/g, ', ').replace(/；/g, '; ');
  out = out.replace(/≥/g, '>=').replace(/获得/g, '+').replace(/\+/g, '+');
  return out;
}

export function adaptLocationDetail(input: AdaptLocationDetailInput): LocationDetailViewDTO {
  const { location, hand, map, rules } = input;
  const locationId = toStr(location.location_id);
  const meta = LOCATION_META_MAP[locationId];
  const exposureObj = asRecord(map.exposure);

  const exposure = toNum(exposureObj.total, toNum(exposureObj.value, 0));
  const exposureMax = toNum(rules.exposure_danger_threshold, 90);
  const sanity = toNum(map.sanity, 0);
  const sanityMax = toNum(map.sanity_max, 10);
  const money = toNum(map.money, 0);
  const actionBudget = toNum(map.action_budget, 0);

  const cards = hand.map((raw) => adaptCard(raw));
  const actionCardsCount = cards.filter((c) => c.cardType === 'action').length;

  const meditationCost = toNum(rules.meditation_action_cost, 3);
  const meditationExposureReduction = toNum(rules.meditation_exposure_reduction, 10);
  const meditationSanityRestore = toNum(rules.meditation_sanity_restore, 1);

  const whitewashCost = toNum(rules.whitewash_money_cost, 5);
  const whitewashExposureReduction = toNum(rules.whitewash_exposure_reduction, 5);

  const slots: LocationSlotDTO[] = asRecordArray(location.slots).map((slot, index) => {
    const targetId = toStr(slot.target_id);
    const labelKey = toStr(slot.label_key);
    const occupiedIds = asStringArray(slot.occupied_by);
    const firstOccupied = occupiedIds[0] ?? null;
    const occupiedCard = firstOccupied
      ? cards.find((c) => c.instanceId === firstOccupied)
      : undefined;
    const lockReason = toStr(slot.lock_reason);

    return {
      targetId,
      slotIndex: toNum(slot.slot_index, index),
      label: translateSlotLabel(labelKey, targetId),
      available: slot.available === true,
      lockReason: lockReason.length > 0 ? translateErrorOrReason(lockReason) : undefined,
      occupiedBy: occupiedCard
        ? occupiedCard.title
        : firstOccupied
          ? bi('已置入行动牌', 'Card Placed')
          : null,
      resolutionTiming: translateResolutionTiming(toStr(slot.resolution_timing, 'month_end')),
      checkText: toStr(slot.check_text)
      ? enCheckText(t(toStr(slot.check_text)))
      : t('无需检定'),
      rewardText: toStr(slot.reward_text)
        ? enCheckText(toStr(slot.reward_text))
        : t('暂无效果'),
    };
  });

  const canMeditate =
    actionCardsCount >= meditationCost &&
    toStr(map.phase) === 'placement';
  const canWhitewash =
    money >= whitewashCost &&
    exposure > 0 &&
    toStr(map.phase) === 'placement';

  return {
    locationId,
    label: translateLocationLabel(locationId, toStr(location.label_key)),
    subtitle: t(meta?.subtitle ?? ''),
    unlocked: location.unlocked === true,
    slots,
    exposure,
    exposureMax,
    sanity,
    sanityMax,
    money,
    actionBudget,
    canMeditate,
    meditationHint: bi(
      bi(
        `消耗 ${meditationCost} 行动牌 · 暴露 -${meditationExposureReduction} · 理智 +${meditationSanityRestore}`,
        `Costs ${meditationCost} action cards · Exposure -${meditationExposureReduction} · Sanity +${meditationSanityRestore}`,
      ),
      `Costs ${meditationCost} Action Cards · Exposure -${meditationExposureReduction} · Sanity +${meditationSanityRestore}`,
    ),
    canWhitewash,
    whitewashHint: bi(
      bi(
        `消耗 ${whitewashCost} 钱 · 暴露 -${whitewashExposureReduction}`,
        `Costs ${whitewashCost} cash · Exposure -${whitewashExposureReduction}`,
      ),
      `Costs ${whitewashCost} Money · Exposure -${whitewashExposureReduction}`,
    ),
    hand: cards,
  };
}
