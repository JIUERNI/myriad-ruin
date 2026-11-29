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
        desc: bi(
          `按「${attrLabel}」与难度 ${difficulty} 执行检定。`,
          `Check ${attrLabel} against difficulty ${difficulty}.`,
        ),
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

    return {
      id,
      label: td(toStr(resp.label, id)),
      desc:
        kind === 'dark'
          ? bi('牺牲一张手牌暗牌直接压下事态。', 'Spend a dark card in hand to suppress this event.')
          : kind === 'accept'
            ? bi('依条件承受代价并取得对应后果。', 'Pay the cost and accept the outcome.')
            : bi('拒绝妥协并承担推拒后的局势变化。', 'Decline and bear the fallout.'),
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
