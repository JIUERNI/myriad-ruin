import { t } from '../../i18n';
import type { DarkInsertViewDTO } from '../screens/types';
import {
  FACTION_META_MAP,
  adaptCard,
  asStringArray,
  bi,
  toNum,
  toStr,
  translateFactionName,
} from './shared';

export interface AdaptDarkInsertInput {
  faction: Record<string, unknown>;
  hand: Record<string, unknown>[];
  map: Record<string, unknown>;
  rules: Record<string, number>;
}

export function adaptDarkInsert(input: AdaptDarkInsertInput): DarkInsertViewDTO {
  const { faction, hand, map, rules } = input;
  const factionId = toStr(faction.faction_id, 'yiti');
  const meta = FACTION_META_MAP[factionId] ?? FACTION_META_MAP.yiti!;
  const pollution = toNum(faction.pollution, 0);
  const topThreshold = toNum(rules.dark_card_top_insert_pollution_threshold, 60);
  const availableBands = new Set(asStringArray(faction.insert_bands));
  const darkCards = hand
    .map((raw) => adaptCard(raw))
    .filter((card) => card.cardType === 'dark');

  const bands: DarkInsertViewDTO['bands'] = [
    {
      position: 'top',
      label: bi(`${t('顶')} · 牌堆顶端`, `${t('顶')} · Deck Top`),
      multiplier: bi('×1.5 污染', '×1.5 Pollution'),
      riskNote: bi(
        `次月立即翻开引爆（需污染 ≥ ${topThreshold}，当前 ${pollution}）。`,
        `Detonates next month (requires Pollution ≥ ${topThreshold}, current ${pollution}).`,
      ),
      available: availableBands.has('top'),
      lockReason: availableBands.has('top')
        ? undefined
        : bi(`需势力污染 ≥ ${topThreshold}`, `Requires Pollution ≥ ${topThreshold}`),
    },
    {
      position: 'middle',
      label: bi(`${t('中')} · 牌堆中段`, `${t('中')} · Deck Middle`),
      multiplier: bi('×1.0 污染', '×1.0 Pollution'),
      riskNote: bi(
        '数月内逐步沉浮并随机轮至牌顶引爆。',
        'Rises within a few months before detonating.',
      ),
      available: availableBands.has('middle') || availableBands.has('mid'),
      lockReason:
        availableBands.has('middle') || availableBands.has('mid')
          ? undefined
          : t('当前不可用'),
    },
    {
      position: 'bottom',
      label: bi(`${t('底')} · 牌堆底端`, `${t('底')} · Deck Bottom`),
      multiplier: bi('×0.6 污染', '×0.6 Pollution'),
      riskNote: bi(
        bi('潜伏期最长，污染系数最低，利于长线蓄谋。', 'Longest dormancy, lowest pollution — built for the long game.'),
        'Longest fuse and lowest pollution multiplier.',
      ),
      available: availableBands.has('bottom'),
      lockReason: availableBands.has('bottom') ? undefined : t('当前不可用'),
    },
  ];

  return {
    factionId: meta.factionId,
    factionName: translateFactionName(factionId),
    month: toNum(map.month, 1),
    minMonth: toNum(faction.dark_insert_min_month, toNum(rules.dark_card_min_month, 4)),
    insertsUsed: toNum(faction.dark_inserts_this_month, 0),
    insertLimit: toNum(faction.dark_insert_limit, 1),
    exposureCost: 2,
    bands,
    darkCards,
  };
}
