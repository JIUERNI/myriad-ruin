import { CardErrorCodes } from '../../core';
import { gameData } from '../../data';
import { getLocale, hasTranslationKey, t, td } from '../../i18n';
import type { CardArtFaction, CardArtType } from '../art';
import type { CardDTO } from '../screens/types';

export function isEnLocale(): boolean {
  return getLocale() === 'en';
}

export function bi(zh: string, en: string): string {
  return isEnLocale() ? en : zh;
}

export function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

export function asRecordArray(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Record<string, unknown> =>
      typeof item === 'object' && item !== null && !Array.isArray(item),
  );
}

export function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item ?? '')).filter((s) => s.length > 0);
}

export function toNum(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function toStr(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return fallback;
}

export interface FactionStaticMeta {
  factionId: CardArtFaction;
  nameKey: string;
  anonymousKey: string;
  subtitleKey: string;
  /** 这一家是什么、能做什么（给不熟设定的玩家） */
  blurbKey: string;
  corner: 'tl' | 'tr' | 'bl' | 'br';
}

export const FACTION_META_MAP: Record<string, FactionStaticMeta> = {
  yiti: {
    factionId: 'yiti',
    nameKey: '义体坊',
    anonymousKey: '未解锁势力',
    subtitleKey: '铜骨机关 · 体魄见长',
    blurbKey: '把身体换成零件的地方。谁都能进，进去的人会欠钱。',
    corner: 'tl',
  },
  jiulv: {
    factionId: 'jiulv',
    nameKey: '旧律山门',
    anonymousKey: '未解锁势力',
    subtitleKey: '刑名法度 · 智力声望',
    blurbKey: '管规矩的那一家，规矩是他们定的。',
    corner: 'tr',
  },
  data_sanctum: {
    factionId: 'data_sanctum',
    nameKey: '数据圣所',
    anonymousKey: '未解锁势力',
    subtitleKey: '秘录星算 · 仙术线索',
    blurbKey: '收记忆、卖档案。城里每个人的过去都在他们的架子上。',
    corner: 'bl',
  },
  nantianmen: {
    factionId: 'nantianmen',
    nameKey: '南天门',
    anonymousKey: '未解锁势力',
    subtitleKey: '城垣枢要 · 终局所在',
    blurbKey: '第四家，在城北。它不打仗，只等别人打完。',
    corner: 'br',
  },
};

export interface LocationStaticMeta {
  locationId: string;
  labelKey: string;
  subtitle: string;
  tag: string;
  x: number;
  y: number;
}

export const LOCATION_META_MAP: Record<string, LocationStaticMeta> = {
  tavern: {
    locationId: 'tavern',
    labelKey: '酒馆',
    subtitle: '市井消息往来之地，可探听传闻或交际结缘。',
    tag: '打探',
    x: 0.42,
    y: 0.36,
  },
  brothel: {
    locationId: 'brothel',
    labelKey: '青楼',
    subtitle: '声色掩映之处，适合刺探隐秘或结交眼线。',
    tag: '交际',
    x: 0.62,
    y: 0.36,
  },
  escort: {
    locationId: 'escort',
    labelKey: '镖局',
    subtitle: '江湖押运堂口，凭体魄接活换取银钱与人情。',
    tag: '接活',
    x: 0.38,
    y: 0.66,
  },
  yamen: {
    locationId: 'yamen',
    labelKey: '衙门',
    subtitle: '公门案牍重地，可投递文书或疏通打点。',
    tag: '公门',
    x: 0.52,
    y: 0.24,
  },
  study: {
    locationId: 'study',
    labelKey: '书斋',
    subtitle: '旧籍藏书之处，静读抄录可长智识。',
    tag: '抄录',
    x: 0.64,
    y: 0.66,
  },
  casino: {
    locationId: 'casino',
    labelKey: '赌场',
    subtitle: '掷骰押注之所，险中求财亦易招惹是非。',
    tag: '押注',
    x: 0.5,
    y: 0.5,
  },
  black_market: {
    locationId: 'black_market',
    labelKey: '黑市',
    subtitle: '暗巷私易所在，可购情报、器物与见不得光的门路。',
    tag: '暗市',
    x: 0.52,
    y: 0.78,
  },
};

export function looksLikeCodeToken(raw: string): boolean {
  const s = raw.trim();
  if (s.length === 0) return false;
  if (/^[A-Z0-9_]{3,}$/.test(s)) return true;
  if (/^[a-z0-9_]+(\.[a-z0-9_]+)+$/i.test(s)) return true;
  if (/^[a-z]+_[a-z0-9_]+$/.test(s)) return true;
  return false;
}

export function translateFactionName(factionId: string): string {
  if (!factionId) return bi('未知势力', 'Unknown Faction');
  const meta = FACTION_META_MAP[factionId];
  if (meta) return t(meta.nameKey);
  if (hasTranslationKey(factionId)) return t(factionId);
  return looksLikeCodeToken(factionId) ? bi('相关势力', 'Faction') : factionId;
}

export function translateLocationLabel(locationId: string, labelKey?: string): string {
  const cleanId = locationId.startsWith('node.') ? locationId.slice(5) : locationId;
  const meta = LOCATION_META_MAP[cleanId];
  if (meta) return t(meta.labelKey);
  if (labelKey && labelKey.length > 0 && hasTranslationKey(labelKey)) {
    return t(labelKey);
  }
  return looksLikeCodeToken(cleanId) ? bi('城中地点', 'Location') : cleanId;
}

export function translateAttributeName(attrId: string): string {
  switch (attrId) {
    case 'physique':
      return t('体魄');
    case 'intelligence':
    case 'intellect':
      return t('智力');
    case 'immortal_art':
    case 'sorcery':
      return t('仙术');
    case 'reputation':
    case 'prestige':
      return t('声望');
    default:
      return looksLikeCodeToken(attrId) ? bi('属性', 'Attribute') : attrId;
  }
}

export function translateResourceLabel(key: string): string {
  switch (key) {
    case 'money':
      return t('金钱');
    case 'exposure':
      return t('暴露');
    case 'sanity':
      return t('理智');
    case 'erosion':
      return bi('侵蚀', 'Erosion');
    case 'clues':
    case 'clue_count':
      return t('线索');
    case 'power':
      return t('势');
    case 'pollution':
      return t('污染');
    case 'alert':
      return t('警觉');
    default:
      return translateAttributeName(key);
  }
}

export function translatePhase(phase: string): string {
  switch (phase) {
    case 'month_start':
      return bi('月初部署', 'Month Start');
    case 'faction_reveal':
      return bi('势力翻牌', 'Faction Reveal');
    case 'draw':
      return bi('摸牌阶段', 'Draw Phase');
    case 'placement':
      return bi('行动落子阶段', 'Placement Phase');
    case 'resolution':
      return bi('落子结算中', 'Resolution');
    case 'event':
    case 'month_event_response':
      return bi('月末事件阶段', 'Month-End Event');
    case 'month_report':
      return bi('月结报告', 'Month Report');
    case 'month_end':
      return bi('月终收束', 'Month End');
    default:
      return phase && !looksLikeCodeToken(phase) ? phase : bi('待启', 'Ready');
  }
}

export function translateWorldStage(stage: string): string {
  switch (stage) {
    case 'early':
      return t('前期');
    case 'mid':
      return t('中期');
    case 'late':
      return t('后期');
    default:
      return looksLikeCodeToken(stage) ? t('前期') : stage;
  }
}

export function translateStance(stance: string): string {
  switch (stance) {
    case 'friendly':
      return t('友好');
    case 'hostile':
      return t('敌对');
    case 'neutral':
    default:
      return t('中立');
  }
}

export function translateRankTierName(tierId: string, rawRankName: string): string {
  if (rawRankName.length > 0 && !looksLikeCodeToken(rawRankName)) {
    return hasTranslationKey(rawRankName) ? t(rawRankName) : rawRankName;
  }
  switch (tierId) {
    case 'white':
      return t('白');
    case 'cyan':
      return t('青');
    case 'vermilion':
      return t('朱');
    case 'black':
      return t('玄');
    default:
      return t('白');
  }
}

const SLOT_SUFFIX_NAMES: Record<string, string> = {
  listen: '听书',
  talk: '搭话',
  inquire: '打听',
  befriend: '结交',
  work: '接活',
  guard: '护送',
  submit: '递状',
  bribe: '打点',
  read: '读书',
  copy: '抄录',
  bet: '下注',
  cheat: '出千',
  trade: '交易',
  buy_info: '买消息',
  consort: '小妾',
  henchman: '小弟',
};

export function translateSlotLabel(labelKey: string, targetId = ''): string {
  const raw = labelKey || targetId;
  if (raw.length === 0) return bi('行动槽位', 'Action Slot');
  if (hasTranslationKey(raw)) return t(raw);
  const trimmed = raw.endsWith('.label') ? raw.slice(0, -'.label'.length) : raw;
  const parts = trimmed.split('.');
  const suffix = parts[parts.length - 1] ?? '';
  const chineseName = SLOT_SUFFIX_NAMES[suffix];
  if (chineseName) return t(chineseName);
  return looksLikeCodeToken(raw) ? bi('行动槽位', 'Action Slot') : raw;
}

export function translateTargetDisplay(targetId: string, labelKey = ''): string {
  const def = targetId ? gameData.targetsById.get(targetId) : undefined;
  const effectiveLabelKey = labelKey || def?.label_key || '';
  const ownerId = def?.owner_id ?? '';
  const slotTitle = translateSlotLabel(effectiveLabelKey, targetId);
  if (ownerId.startsWith('node.')) {
    const locName = translateLocationLabel(ownerId.slice(5));
    return `${locName} · ${slotTitle}`;
  }
  if (ownerId && FACTION_META_MAP[ownerId]) {
    return `${translateFactionName(ownerId)} · ${slotTitle}`;
  }
  return slotTitle;
}

export function translateCardName(cardId: string, fallback = ''): string {
  if (cardId) {
    const def = gameData.cardsById.get(cardId);
    if (def) {
      const meta = asRecord(def.metadata);
      const name = toStr(meta.display_name);
      if (name.length > 0) return t(name);
      if (def.title_key && hasTranslationKey(def.title_key)) return t(def.title_key);
    }
    if (hasTranslationKey(cardId)) return t(cardId);
  }
  if (fallback && !looksLikeCodeToken(fallback)) return t(fallback);
  return bi('未名卡牌', 'Unnamed Card');
}

export function translateEventName(eventId: string, fallback = ''): string {
  if (eventId) {
    const def = gameData.eventsById.get(eventId);
    if (def && def.display_name) return td(def.display_name);
    if (hasTranslationKey(eventId)) return t(eventId);
  }
  if (fallback && !looksLikeCodeToken(fallback)) return fallback;
  return bi('月度事件', 'Monthly Event');
}

export function translateLineageName(lineageId: string, fallback = ''): string {
  if (lineageId) {
    const def = gameData.lineagesById.get(lineageId);
    if (def && def.display_name) return t(def.display_name);
    if (hasTranslationKey(lineageId)) return t(lineageId);
  }
  if (fallback && !looksLikeCodeToken(fallback)) return fallback;
  return bi('既定出身', 'Selected Lineage');
}

export function translateBranchName(branchId: string, fallback = ''): string {
  if (branchId) {
    const def = gameData.branchesById.get(branchId);
    if (def && def.display_name) return def.display_name;
  }
  if (fallback && !looksLikeCodeToken(fallback)) return fallback;
  return bi('阶位支线', 'Rank Branch');
}

export function translateEndingName(endingId: string, fallback = ''): string {
  if (endingId) {
    const def = gameData.endingsById.get(endingId);
    if (def) {
      // outcome_name 可能是代码 token（account_cleared），优先用可读标题
      const name = def.outcome_name || '';
      if (name.length > 0 && !looksLikeCodeToken(name)) return name;
      if (def.title) return def.title;
    }
    if (hasTranslationKey(endingId)) return t(endingId);
  }
  if (fallback && !looksLikeCodeToken(fallback)) return fallback;
  return bi('终局定案', 'Run Conclusion');
}

export function translateOutcome(rawOutcome: string): string {
  switch (rawOutcome.trim().toLowerCase()) {
    case 'success':
    case 'succeeded':
      return bi('已应承 · 成功', 'Succeeded');
    case 'failure':
    case 'fail':
    case 'failed':
      return bi('失利未成', 'Failed');
    case 'accept':
    case 'accepted':
      return bi('已应承', 'Accepted');
    case 'decline':
    case 'declined':
      return bi('已婉拒', 'Declined');
    case 'attribute':
      return bi('凭属性应对', 'Attribute Check');
    case 'dark_override':
    case 'dark_overridden':
    case 'overridden':
      return bi('暗牌压下', 'Dark Card Override');
    case 'pass':
    case 'passed':
      return bi('检定通过', 'Passed');
    case 'resolved':
      return bi('已结算', 'Resolved');
    case 'neutral':
      return bi('平局收场', 'Neutral');
    case 'skipped':
      return bi('已略过', 'Skipped');
    case 'cancelled':
    case 'canceled':
      return bi('已撤回', 'Cancelled');
    default:
      return looksLikeCodeToken(rawOutcome) || /^[a-z]+$/i.test(rawOutcome.trim())
        ? bi('已处置', 'Processed')
        : rawOutcome;
  }
}

export function translatePosition(pos: string): string {
  switch (pos) {
    case 'top':
      return t('顶');
    case 'middle':
    case 'mid':
      return t('中');
    case 'bottom':
      return t('底');
    default:
      return bi('牌堆', 'Deck');
  }
}

const REASON_TEXT_MAP: Record<string, [string, string]> = {
  dark_acquisition: ['获取暗牌', 'Dark card acquired'],
  initial_draw: ['月初抽牌', 'Initial monthly draw'],
  month_draw: ['月初摸牌', 'Monthly draw'],
  placement: ['地点落子', 'Location placement'],
  placement_cost: ['落子消耗', 'Placement cost'],
  meditation: ['静修避锋', 'Meditation'],
  whitewash: ['疏通洗白', 'Exposure whitewash'],
  interest: ['月结债息', 'Monthly interest'],
  faction_intel: ['刺探势力内幕', 'Faction intel'],
  home_training: ['居家修习', 'Home training'],
  industry: ['势力产业', 'Faction industry'],
  rank_promote: ['阶位晋升', 'Rank promotion'],
  rank_branch: ['阶位支线', 'Rank branch'],
  effect: ['效果结算', 'Effect triggered'],
  resolution: ['落子结算', 'Resolution'],
  discard: ['弃置手牌', 'Hand discard'],
  sanctum: ['圣所见证', 'Sanctum witness'],
  counter_b_line_takeover: ['驳斥罪状接管', 'Countered takeover'],
  retire: ['申请退休', 'Retirement request'],
  event: ['月末事件', 'Month-end event'],
  dark_event_override: ['暗牌压下事件', 'Dark event override'],
  audit: ['势力稽查', 'Faction audit'],
  pollution: ['污染蔓延', 'Pollution spread'],
  collapse: ['势力崩解', 'Faction collapse'],
  non_attack: ['发动非攻', 'Non-Attack declared'],
  command: ['局势指令', 'Command executed'],
  reward: ['行动收获', 'Action reward'],
};

export function translateReason(raw: string): string {
  if (!raw) return '';
  if (hasTranslationKey(raw)) return t(raw);
  const direct = REASON_TEXT_MAP[raw];
  if (direct) return bi(direct[0], direct[1]);
  if (raw.startsWith('card.')) return translateCardName(raw);
  if (raw.startsWith('event.')) return translateEventName(raw);
  if (raw.startsWith('target.')) return translateTargetDisplay(raw);
  if (raw.startsWith('effect.')) return bi('行动效果', 'Action Effect');
  if (raw.startsWith('lineage.')) return translateLineageName(raw);
  if (raw in FACTION_META_MAP) return translateFactionName(raw);
  if (looksLikeCodeToken(raw)) return bi('局势变动', 'Situation change');
  return raw;
}

const ERROR_CODE_TEXT_KEYS: Record<string, string> = {
  [CardErrorCodes.WRONG_PHASE]: '当前阶段不能执行此操作',
  [CardErrorCodes.NOT_IN_HAND]: '该卡牌已不在手牌中',
  [CardErrorCodes.CARD_NOT_FOUND]: '卡牌不存在或已不在手牌中',
  [CardErrorCodes.CARD_NOT_ALLOWED]: '该卡牌不能用于此槽位',
  [CardErrorCodes.TARGET_NOT_FOUND]: '地点槽位不存在',
  [CardErrorCodes.TARGET_HIDDEN]: '未解锁势力',
  [CardErrorCodes.LOCATION_CLOSED]: '当前不可用',
  [CardErrorCodes.TARGET_LOCKED]: '当前不可用',
  [CardErrorCodes.TARGET_FULL]: '地点槽位已满',
  [CardErrorCodes.SLOT_OCCUPIED]: '该槽本月已使用（下月刷新）',
  [CardErrorCodes.ACTION_BUDGET_EXHAUSTED]: '本月行动牌已用完',
  [CardErrorCodes.NOT_ENOUGH_ACTION_CARDS]: '本月行动牌已用完',
  [CardErrorCodes.NOT_ENOUGH_MONEY]: '金钱不足',
  [CardErrorCodes.NOT_ENOUGH_CONTACTS]: '人脉卡不足',
  [CardErrorCodes.DARK_LIMIT_REACHED]: '暗牌手牌已满，无法再获得暗牌',
  [CardErrorCodes.DARK_INSERT_TOO_EARLY]: '当前不能放入暗牌暂存',
  [CardErrorCodes.REQUIREMENT_NOT_MET]: '当前不可用',
  [CardErrorCodes.RUN_ENDED]: '本局已经结束，返回主界面后可开始新局',
  [CardErrorCodes.HAND_LIMIT_REACHED]: '手牌已满',
  [CardErrorCodes.HAND_CARD_NOT_FOUND]: '卡牌不存在或已不在手牌中',
  [CardErrorCodes.INTERVENTION_UNAVAILABLE]: '需要一张行动牌，且当前明牌可干预',
  [CardErrorCodes.MONTH_EVENT_NOT_PENDING]: '当前没有待响应的月末事件',
  [CardErrorCodes.INVALID_RESPONSE]: '该事件选项当前不可用',
  [CardErrorCodes.RETIREMENT_ALREADY_REQUESTED]: '本局已经申请过退休',
};

export function translateErrorOrReason(codeOrText: string): string {
  if (codeOrText.length === 0) return '';
  if (hasTranslationKey(codeOrText)) return t(codeOrText);
  const mappedKey =
    ERROR_CODE_TEXT_KEYS[codeOrText] ?? ERROR_CODE_TEXT_KEYS[codeOrText.toUpperCase()];
  if (mappedKey) return t(mappedKey);
  return translateReason(codeOrText);
}

export function translateResolutionTiming(timing: string): string {
  switch (timing) {
    case 'immediate':
    case 'on_commit':
      return bi('落子即结', 'On Commit');
    case 'on_resolve':
    case 'month_end':
      return bi('月末结算', 'Month End');
    case 'on_draw':
      return bi('抽牌即结', 'On Draw');
    case 'delayed':
      return bi('延后结算', 'Delayed');
    case 'none':
      return bi('无结算时机', 'None');
    default:
      return looksLikeCodeToken(timing) ? bi('即时结算', 'Immediate') : timing;
  }
}

export function resolveTextKey(key: string, fallback: string): string {
  if (key.length > 0 && hasTranslationKey(key)) {
    return t(key);
  }
  if (fallback.length > 0) {
    return hasTranslationKey(fallback) ? t(fallback) : fallback;
  }
  return '';
}

function toCardArtType(rawType: string): CardArtType {
  switch (rawType) {
    case 'dark':
      return 'dark';
    case 'person':
      return 'person';
    case 'item':
      return 'item';
    case 'faction_face_up':
      return 'faction_face_up';
    case 'event':
      return 'event';
    case 'action':
    default:
      return 'action';
  }
}

function cardTypeBadge(cardType: CardArtType, subtype: string): string {
  switch (cardType) {
    case 'dark':
      return subtype === 'shell' ? bi('暗牌 · 壳', 'Dark · Shell') : t('暗牌');
    case 'person':
      return bi('人物', 'Person');
    case 'item':
      return bi('器物', 'Item');
    case 'faction_face_up':
      return t('明牌');
    case 'event':
      return bi('事件', 'Event');
    case 'action':
    default:
      return bi('行动', 'Action');
  }
}

function toCardArtFaction(rawFaction: string): CardArtFaction | undefined {
  if (
    rawFaction === 'yiti' ||
    rawFaction === 'jiulv' ||
    rawFaction === 'data_sanctum' ||
    rawFaction === 'nantianmen'
  ) {
    return rawFaction;
  }
  return undefined;
}

export function adaptCard(raw: Record<string, unknown>, factionOverride?: CardArtFaction): CardDTO {
  const rawType = toStr(raw.type, 'action');
  const cardType = toCardArtType(rawType);
  const subtype = toStr(raw.subtype);
  const titleKey = toStr(raw.title_key);
  const textKey = toStr(raw.text_key);
  const displayName = toStr(raw.display_name);
  const displayText = td(toStr(raw.display_text));
  const definitionId = toStr(raw.definition_id, toStr(raw.id));
  const instanceId = toStr(raw.instance_id, definitionId);
  const profile = (raw.type_profile ?? {}) as Record<string, unknown>;
  const meta = (raw.metadata ?? {}) as Record<string, unknown>;
  const profileZh = toStr(profile.effect_text) || toStr(meta.effect);
  const profileEn = toStr(profile.effect_text_en) || toStr(meta.effect_en);
  const effectText =
    getLocale() === 'en' && toStr(raw.effect_text_en).length > 0
      ? toStr(raw.effect_text_en)
      : getLocale() === 'en' && profileEn.length > 0
        ? profileEn
        : toStr(raw.effect_text).length > 0
          ? toStr(raw.effect_text)
          : profileZh;

  // 器物：卡面必须写清「这个是干什么的」（2026-12-11）
  let itemEffectText = '';
  if (cardType === 'item') {
    const def = gameData.cardsById.get(definitionId);
    const defProfile = (def?.type_profile ?? {}) as Record<string, unknown>;
    const ids = [
      ...((defProfile.use_effects as string[] | undefined) ?? []),
      ...(((def as unknown as { effect_refs?: string[] })?.effect_refs) ?? []),
    ];
    const lines = ids
      .map((id) => gameData.effectsById.get(id)?.display_text ?? '')
      .filter((x) => x.length > 0)
      // effect display_text 自带「器物名：」前缀，去掉避免重复
      .map((x) => (x.includes('：') ? x.split('：').slice(1).join('：') : x));
    const isPill = subtype === 'pill';
    if (lines.length > 0) {
      itemEffectText = isPill
        ? `${t('道具界面使用')}：${lines.join(' · ')}`
        : `${t('使用')}：${lines.join(' · ')}`;
    } else {
      itemEffectText = t('非攻筹码：计 5 分，不消耗');
    }
  }

  const title = resolveTextKey(
    titleKey,
    displayName || (definitionId ? translateCardName(definitionId) : t('未知卡牌')),
  );
  const description = resolveTextKey(textKey, displayText);

  let inferredFaction = factionOverride;
  if (!inferredFaction) {
    for (const key of Object.keys(FACTION_META_MAP)) {
      if (definitionId.includes(`.${key}.`) || definitionId.startsWith(`${key}.`)) {
        inferredFaction = toCardArtFaction(key);
        break;
      }
    }
  }

  // 卡面角标：行动牌花费 / 金钱 / 暴露提示（最多两枚）
  const marks: Array<{ text: string; tone?: 'ink' | 'accent' | 'muted' }> = [];
  const cardCost = toNum(raw.action_card_cost, 0);
  const moneyCost = toNum(raw.money_cost, 0);
  const exposureHint = toNum(raw.exposure_hint, 0);
  if (cardCost > 0) marks.push({ text: `${t('行动牌')} ${cardCost}`, tone: 'ink' });
  if (moneyCost > 0) marks.push({ text: `${t('钱')} ${moneyCost}`, tone: 'ink' });
  if (marks.length < 2 && exposureHint !== 0) {
    marks.push({
      text: `${t('暴露')} ${exposureHint > 0 ? '+' : '−'}${Math.abs(exposureHint)}`,
      tone: 'accent',
    });
  }

  return {
    instanceId,
    definitionId,
    title,
    description,
    effectText:
      itemEffectText.length > 0
        ? itemEffectText
        : effectText.length > 0
          ? t(effectText)
          : undefined,
    badge: cardTypeBadge(cardType, subtype),
    cardType,
    subtype: subtype.length > 0 ? subtype : undefined,
    faction: inferredFaction,
    surface: cardType === 'dark' ? 'burned' : 'silk',
    ...(marks.length > 0 ? { marks } : {}),
    ...(cardType === 'person' ? { portraitCardId: definitionId } : {}),
  };
}

export function formatPublicEvent(ev: Record<string, unknown>): {
  tag: string;
  text: string;
  danger?: boolean;
} {
  const kind = toStr(ev.kind);
  const month = toNum(ev.month, 0);
  const factionId = toStr(ev.faction_id);
  const factionName = factionId ? translateFactionName(factionId) : '';

  switch (kind) {
    case 'run_started':
      return {
        tag: bi('启局', 'Start'),
        text: bi(
          `第 ${month || 1} 月启局完成，手牌已分发至案头（${toNum(ev.hand_size, 0)} 张）。`,
          `Run started in Month ${month || 1} with ${toNum(ev.hand_size, 0)} cards in hand.`,
        ),
      };
    case 'lineage_documented_placeholder': {
      const linName = translateLineageName(toStr(ev.lineage_id));
      return {
        tag: bi('家世', 'Lineage'),
        text: bi(`已择定家世「${linName}」入局。`, `Selected lineage "${linName}".`),
      };
    }
    case 'action_cards_drawn':
      return {
        tag: bi('摸牌', 'Draw'),
        text: bi(
          `摸入 ${toNum(ev.count, 0)} 张行动牌入掌。`,
          `Drew ${toNum(ev.count, 0)} action card(s).`,
        ),
      };
    case 'month_faction_batches_completed':
      return {
        tag: bi('势力', 'Factions'),
        text: bi(
          `各方势力完成当月抽牌，公开明牌 ${toNum(ev.public_reveal_count, 0)} 张。`,
          `Factions completed monthly draw (${toNum(ev.public_reveal_count, 0)} public reveals).`,
        ),
      };
    case 'month_event_response_started': {
      const count = Array.isArray(ev.event_ids) ? ev.event_ids.length : 1;
      return {
        tag: bi('事件', 'Event'),
        text: bi(
          `月末波澜已起，待应对 ${count} 起事件。`,
          `${count} month-end event(s) require response.`,
        ),
      };
    }
    case 'month_event_responded': {
      const evName = translateEventName(toStr(ev.event_id));
      const respText = translateOutcome(toStr(ev.response_id, toStr(ev.outcome)));
      return {
        tag: bi('事件', 'Event'),
        text: bi(`事件「${evName}」：${respText}。`, `Event "${evName}": ${respText}.`),
      };
    }
    case 'face_up_intervention_locked':
      return {
        tag: bi('干预', 'Intervene'),
        text: bi(
          `已锁定对【${factionName}】本月明牌的干预。`,
          `Locked intervention on ${factionName}'s face-up card.`,
        ),
      };
    case 'faction_face_up_resolved': {
      const cardName = translateCardName(toStr(ev.card_id));
      const collapsedNote = ev.collapsed === true ? bi('，该势力随之倾覆', ' (faction collapsed)') : '';
      return {
        tag: bi('明牌', 'Face-Up'),
        text: bi(
          `【${factionName}】明牌「${cardName}」已结算${collapsedNote}。`,
          `${factionName} resolved face-up "${cardName}"${collapsedNote}.`,
        ),
        danger: ev.collapsed === true,
      };
    }
    case 'faction_collapse_spread': {
      const srcName = translateFactionName(toStr(ev.source_faction_id));
      const amt = toNum(ev.amount, 0);
      return {
        tag: bi('波及', 'Spread'),
        text: bi(
          `【${srcName}】动荡波及【${factionName}】，污染 +${amt}。`,
          `Turmoil from ${srcName} spread to ${factionName} (+${amt} pollution).`,
        ),
        danger: true,
      };
    }
    case 'faction_collapse_propagated': {
      const targets = asStringArray(ev.target_faction_ids).map(translateFactionName);
      return {
        tag: bi('倾覆', 'Collapse'),
        text: bi(
          `【${factionName}】倾覆余波牵连：${targets.join('、') || '周边势力'}。`,
          `${factionName} collapse affected: ${targets.join(', ') || 'nearby factions'}.`,
        ),
        danger: true,
      };
    }
    case 'faction_flaw_collected': {
      const factionId = toStr(ev.faction_id);
      const meta = FACTION_META_MAP[factionId as keyof typeof FACTION_META_MAP];
      const who = meta ? t(meta.nameKey) : factionId;
      const text = toStr(ev.flaw_text);
      const count = toNum(ev.count, 0);
      const total = toNum(ev.total, 3);
      return {
        tag: bi('破绽', 'Flaw'),
        text: bi(`【${who}】${text}（${count}/${total}）`, `[${who}] ${text} (${count}/${total})`),
      };
    }
    case 'month_report_ready':
      return {
        tag: bi('月报', 'Report'),
        text: bi(
          `第 ${month || 1} 月卷宗月报已归档。`,
          `Month ${month || 1} report archived.`,
        ),
      };
    case 'run_ended': {
      const outcomeName = translateEndingName(toStr(ev.ending_id), toStr(ev.outcome_name));
      return {
        tag: bi('终局', 'Ending'),
        text: bi(`局势已定：${outcomeName}。`, `Run concluded: ${outcomeName}.`),
      };
    }
    case 'month_end_hooks_pending':
      return {
        tag: bi('月结', 'Closing'),
        text: bi('本月仍有收束事项等待处置。', 'Pending month-end items remain.'),
      };
    case 'month_ended':
      return {
        tag: bi('月终', 'Month End'),
        text: bi(`第 ${month || 1} 月圆满收束。`, `Month ${month || 1} concluded.`),
      };
    case 'placement_committed': {
      const targetText = translateTargetDisplay(toStr(ev.target_id));
      const cardName = translateCardName(toStr(ev.definition_id));
      return {
        tag: bi('落子', 'Place'),
        text: bi(
          `在「${targetText}」置入【${cardName}】。`,
          `Placed "${cardName}" at ${targetText}.`,
        ),
      };
    }
    case 'card_returned_to_hand':
      return {
        tag: bi('撤回', 'Return'),
        text: bi('将一枚已置卡牌撤回手牌。', 'Returned a placed card to hand.'),
      };
    case 'card_relocated': {
      const fromText = translateTargetDisplay(toStr(ev.from_target_id));
      const toText = translateTargetDisplay(toStr(ev.target_id));
      return {
        tag: bi('调动', 'Relocate'),
        text: bi(
          `将卡牌由「${fromText}」移往「${toText}」。`,
          `Moved card from ${fromText} to ${toText}.`,
        ),
      };
    }
    case 'rank_branches_evaluated': {
      const count = toNum(ev.count, 0);
      if (count <= 0) {
        return { tag: bi('支线', 'Branch'), text: bi('本月无支线结案。', 'No branches closed this month.') };
      }
      return {
        tag: bi('支线', 'Branch'),
        text: bi(`本月阶位支线结案 ${count} 条，器物已入手。`, `${count} rank branch(es) closed this month; items added to hand.`),
      };
    }
    case 'hand_card_added': {
      const reasonText = translateReason(toStr(ev.reason, 'reward'));
      return {
        tag: bi('得牌', 'Card+'),
        text: bi(`手牌新增 1 张（${reasonText}）。`, `Added 1 card to hand (${reasonText}).`),
      };
    }
    case 'hand_card_removed':
    case 'hand_card_discarded': {
      const reasonText = translateReason(toStr(ev.reason, 'discard'));
      return {
        tag: bi('弃牌', 'Discard'),
        text: bi(`手牌移出 1 张（${reasonText}）。`, `Removed 1 card from hand (${reasonText}).`),
      };
    }
    case 'hand_sorted':
    case 'hand_card_moved':
      return {
        tag: bi('理牌', 'Sort'),
        text: bi('调整了手牌顺序。', 'Reordered cards in hand.'),
      };
    case 'faction_card_played': {
      const cardName = translateCardName(toStr(ev.card_id));
      return {
        tag: bi('翻牌', 'Drawn'),
        text: bi(
          `【${factionName}】牌堆翻出「${cardName}」。`,
          `${factionName} drew "${cardName}".`,
        ),
      };
    }
    case 'dark_card_inserted':
    case 'faction_deck_inserted': {
      const posText = translatePosition(toStr(ev.position));
      return {
        tag: bi('暗牌', 'Dark'),
        text: bi(
          `向【${factionName}】牌堆【${posText}】部植入了一张暗牌。`,
          `Inserted a dark card into ${factionName} (${posText}).`,
        ),
        danger: true,
      };
    }
    case 'exposure_applied': {
      const amt = toNum(ev.amount, 0);
      const total = toNum(ev.total, 0);
      const src = translateReason(toStr(ev.source_id, 'effect'));
      const sign = amt >= 0 ? `+${amt}` : `${amt}`;
      return {
        tag: '暴露',
        text: bi(
          `暴露 ${sign}（当前 ${total}，缘由：${src}）。`,
          `Exposure ${sign} (total ${total}, via ${src}).`,
        ),
        danger: amt > 0,
      };
    }
    case 'exposure_threshold_reached':
      return {
        tag: bi('警戒', 'Alert'),
        text: bi(
          `暴露触及临界线 ${toNum(ev.threshold, 90)}（当前 ${toNum(ev.total, 0)}）。`,
          `Exposure reached threshold ${toNum(ev.threshold, 90)} (total ${toNum(ev.total, 0)}).`,
        ),
        danger: true,
      };
    case 'faction_pollution_changed': {
      const amt = toNum(ev.amount, 0);
      const sign = amt >= 0 ? `+${amt}` : `${amt}`;
      return {
        tag: '污染',
        text: bi(
          `【${factionName}】污染 ${sign}（当前 ${toNum(ev.pollution, 0)}）。`,
          `${factionName} pollution ${sign} (now ${toNum(ev.pollution, 0)}).`,
        ),
        danger: amt > 0,
      };
    }
    case 'dark_card_detonated': {
      const revealed = asRecord(ev.card_revealed);
      const cardName = toStr(revealed.display_name) || translateCardName(toStr(revealed.id));
      const pol = toNum(ev.pollution_applied, 0);
      const discovered = ev.discovered === true;
      return {
        tag: bi('引爆', 'Detonate'),
        text: bi(
          `【${factionName}】暗牌「${cardName}」引爆，污染 +${pol}${discovered ? '（行藏已被察觉）' : ''}。`,
          `Dark card "${cardName}" detonated in ${factionName} (+${pol} pollution${discovered ? ', discovered' : ''}).`,
        ),
        danger: true,
      };
    }
    case 'faction_audit_triggered':
      return {
        tag: bi('稽查', 'Audit'),
        text: bi(
          `【${factionName}】启动内部稽查，当前暴露总计 ${toNum(ev.exposure_total, toNum(ev.exposure, 0))}。`,
          `${factionName} triggered an audit (exposure total ${toNum(ev.exposure_total, toNum(ev.exposure, 0))}).`,
        ),
        danger: true,
      };
    case 'faction_relation_changed': {
      const facA = translateFactionName(toStr(ev.faction_a));
      const facB = translateFactionName(toStr(ev.faction_b));
      const delta = toNum(ev.delta, 0);
      const sign = delta >= 0 ? `+${delta}` : `${delta}`;
      return {
        tag: bi('外交', 'Relation'),
        text: bi(
          `【${facA}】与【${facB}】关系变动 ${sign}（现为 ${toNum(ev.after, 0)}）。`,
          `${facA} – ${facB} relation ${sign} (now ${toNum(ev.after, 0)}).`,
        ),
      };
    }
    default: {
      const safeText = toStr(ev.display_text);
      if (safeText.length > 0 && !looksLikeCodeToken(safeText)) {
        return {
          tag: bi('纪要', 'Note'),
          text: safeText,
        };
      }
      return {
        tag: bi('动态', 'Log'),
        text: bi('记录了一次局势变动。', 'Recorded a state update.'),
      };
    }
  }
}
