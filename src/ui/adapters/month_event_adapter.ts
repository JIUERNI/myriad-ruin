import { gameData } from '../../data';
import { t, td } from '../../i18n';
import type { MonthEventOptionDTO, MonthEventViewDTO } from '../screens/types';
import {
  asRecord,
  asRecordArray,
  bi,
  toNum,
  toStr,
  translateAttributeName,
  translateErrorOrReason,
  translateEventName,
} from './shared';

export interface AdaptMonthEventInput {
  month: Record<string, unknown>;
  map?: Record<string, unknown>;
}

function translateEventCategory(category: string): string {
  switch (category) {
    case '麻烦':
      return bi('麻烦', 'Trouble');
    case '危机':
      return bi('危机', 'Crisis');
    case '机遇':
      return bi('机遇', 'Opportunity');
    default:
      return category || bi('月变', 'Event');
  }
}


function effectTexts(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const out: string[] = [];
  for (const raw of ids) {
    const id = toStr(raw);
    if (id.length === 0) continue;
    const text = gameData.effectsById.get(id)?.display_text;
    if (text && text.length > 0) out.push(td(text));
  }
  return out;
}

function costTextOf(cost: Record<string, unknown>): string {
  const parts: string[] = [];
  const money = toNum(cost.money, 0);
  if (money > 0) parts.push(t('%d 钱', money));
  const hand = toNum(cost.hand_cards, 0);
  if (hand > 0) parts.push(t('%d 张手牌', hand));
  return parts.join(' + ');
}

export function adaptMonthEvent(input: AdaptMonthEventInput): MonthEventViewDTO {
  const { month, map } = input;
  const monthNum = toNum(month.month, 1);
  const events = asRecordArray(month.events);
  const current = events[0] ?? {};
  const attrs = asRecord(map?.attributes);

  const eventId = toStr(current.event_id, 'event.none');
  const title = translateEventName(
    eventId,
    td(toStr(current.display_name, t('月末事件 · 第 %d 月', monthNum))),
  );
  const category = translateEventCategory(toStr(current.category, '月变'));
  const displayText = td(toStr(current.display_text, t('当前没有待响应的月末事件')));
  const attrCheck = asRecord(current.attribute_check);
  const rawResponses = asRecordArray(current.responses);
  const acceptCost = asRecord(current.accept_cost);
  const acceptEffects = effectTexts(current.accept_effects);
  const declineEffects = effectTexts(current.decline_effects);
  const darkEffects = effectTexts(current.dark_override_effects);
  const acceptCostText = costTextOf(acceptCost);

  const options: MonthEventOptionDTO[] = rawResponses.slice(0, 4).map((resp) => {
    const id = toStr(resp.response_id, 'decline');
    const blockedReason = toStr(resp.blocked_reason);
    const enabled = resp.enabled !== false && blockedReason.length === 0;

    if (id === 'attribute') {
      const attrId = toStr(attrCheck.attribute, 'physique');
      const difficulty = toNum(attrCheck.difficulty, 5);
      const attrValue = toNum(attrCheck.attribute_value, toNum(attrs[attrId], 0));
      const attrLabel = translateAttributeName(attrId);
      return {
        id,
        label: td(toStr(resp.label, bi(`凭${attrLabel}应对`, `Use ${attrLabel}`))),
        desc: `${bi(`检定「${attrLabel}」难度 ${difficulty}`, `Check ${attrLabel} vs ${difficulty}`)}\n${
          acceptCostText.length > 0 ? `${bi('成功（付', 'Success (pay ')}${acceptCostText}）：` : bi('成功：', 'Success: ')
        }${acceptEffects.length > 0 ? acceptEffects.join('、') : bi('按条件结算', 'resolved by condition')}\n${bi(
          '失败：',
          'Failure: ',
        )}${declineEffects.length > 0 ? declineEffects.join('、') : bi('无事', 'nothing else')} · ${bi(
          `${attrLabel} -1`,
          `${attrLabel} -1`,
        )}`,
        kind: 'check',
        attrName: attrLabel,
        attrValue,
        difficulty,
        enabled,
        disabledReason: blockedReason.length > 0 ? translateErrorOrReason(blockedReason) : undefined,
      };
    }

    const kind: MonthEventOptionDTO['kind'] =
      id === 'accept' ? 'accept' : id === 'dark_override' ? 'dark' : 'reject';

    const labelText = td(toStr(resp.label, id));
    const joined = (texts: string[], fallback: string) =>
      texts.length > 0 ? texts.join('、') : fallback;
    // 结果与标题重复时不再重复一遍
    const resultLine = (texts: string[], fallback: string) => {
      const text = joined(texts, fallback);
      if (text === labelText) return bi('按该条所述结算', 'resolved as stated');
      return text;
    };

    const desc =
      kind === 'dark'
        ? `${bi('消耗 1 张暗牌 · 暴露 +30', 'Spend 1 dark card · Exposure +30')}\n${bi(
            '结果：',
            'Result: ',
          )}${resultLine(darkEffects.length > 0 ? darkEffects : acceptEffects, bi('压住事态', 'Event suppressed'))}`
        : kind === 'accept'
          ? `${
              acceptCostText.length > 0 ? `${bi('代价：', 'Cost: ')}${acceptCostText}\n` : ''
            }${bi('结果：', 'Result: ')}${resultLine(acceptEffects, bi('按条件结算', 'resolved by condition'))}`
          : `${bi('拒绝这次：', 'Decline: ')}${joined(
              declineEffects,
              bi('不付代价，事态搁置', 'no cost, the event is left hanging'),
            )}`;

    return {
      id,
      label: td(toStr(resp.label, id)),
      desc,
      kind,
      tag:
        kind === 'accept'
          ? bi('承接', 'Accept')
          : kind === 'dark'
            ? bi('暗线', 'Dark Line')
            : bi('回绝', 'Decline'),
      enabled,
      disabledReason: blockedReason.length > 0 ? translateErrorOrReason(blockedReason) : undefined,
    };
  });

  const lines = displayText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  return {
    month: monthNum,
    eventIndex: toNum(current.pending_index, 0) + 1,
    eventTotal: Math.max(1, toNum(current.pending_total, events.length || 1)),
    eventId,
    title,
    kicker: `${t('第 %d 月', monthNum)} · ${td(category)}`,
    seed: `${monthNum}-${eventId}`,
    lines: lines.length > 0 ? lines : [displayText],
    options,
  };
}
