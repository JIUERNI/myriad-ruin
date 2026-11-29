import type { CommandResult, MapView } from '../../core';

/**
 * 集成阶段动画事件协议（由 src/ui/app/store.ts 产出，
 * 由 src/ui/motion/director.tsx 的 <AnimationDirector events={...} onDrained={...} /> 消费）。
 */
export type AnimationEvent =
  | { type: 'card_drawn'; cardIds: string[]; count?: number }
  | { type: 'card_committed'; cardId?: string; label?: string; targetId?: string }
  | {
      type: 'dark_inserted';
      factionId: string;
      factionName?: string;
      position: 'top' | 'middle' | 'bottom';
      cardTitle?: string;
    }
  | { type: 'exposure_delta'; delta: number; before: number; after: number; max?: number }
  | {
      type: 'check_resolved';
      label?: string;
      attrName?: string;
      rate: number;
      roll?: number;
      success: boolean;
    }
  | { type: 'month_advanced'; fromMonth: number; toMonth: number; stageLabel?: string }
  | {
      type: 'ending_reached';
      endingId: string;
      title?: string;
      category?: 'victory' | 'pseudo' | 'defeat';
    };

function toNum(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function asRec(v: unknown): Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
}

const FACTION_LABELS: Record<string, string> = {
  yiti: '义体坊',
  jiulv: '旧律山门',
  data_sanctum: '数据圣所',
  nantianmen: '南天门',
};

const STAGE_LABELS: Record<string, string> = {
  early: '初期',
  mid: '中期',
  late: '后期',
};

function normalizeBand(raw: unknown): 'top' | 'middle' | 'bottom' {
  const s = String(raw ?? '').toLowerCase();
  if (s === 'top') return 'top';
  if (s === 'bottom') return 'bottom';
  return 'middle';
}

/**
 * 对比命令执行前后的 MapView 与命令事件日志，提取标准 AnimationEvent[]。
 */
export function extractAnimationEvents(
  result: CommandResult | null,
  prevMap: MapView | null,
  nextMap: MapView | null,
  extra?: {
    band?: 'top' | 'middle' | 'bottom';
    cardTitle?: string;
    endingTitle?: string;
    endingCategory?: 'victory' | 'pseudo' | 'defeat';
    exposureMax?: number;
  },
): AnimationEvent[] {
  if (!result || !result.ok) {
    return [];
  }
  const out: AnimationEvent[] = [];

  for (const ev of result.events) {
    const kind = String(ev.kind ?? '');
    const payload = asRec(ev.payload);

    switch (kind) {
      case 'action_cards_drawn': {
        const rawIds = Array.isArray(ev.instance_ids)
          ? ev.instance_ids
          : Array.isArray(payload.instance_ids)
            ? payload.instance_ids
            : [];
        const cardIds = rawIds.map((x) => String(x));
        const count = toNum(ev.count ?? payload.count, cardIds.length);
        if (count > 0 || cardIds.length > 0) {
          out.push({ type: 'card_drawn', cardIds, count });
        }
        break;
      }
      case 'placement_committed': {
        const targetId = String(ev.target_id ?? payload.target_id ?? '');
        const cardId = String(ev.instance_id ?? payload.instance_id ?? '');
        if (targetId.length > 0) {
          out.push({
            type: 'card_committed',
            ...(cardId ? { cardId } : {}),
            targetId,
          });
        }
        break;
      }
      case 'dark_card_inserted': {
        const factionId = String(ev.faction_id ?? payload.faction_id ?? '');
        out.push({
          type: 'dark_inserted',
          factionId,
          ...(FACTION_LABELS[factionId] ? { factionName: FACTION_LABELS[factionId] } : {}),
          position: extra?.band ?? normalizeBand(result.details.band),
          ...(extra?.cardTitle ? { cardTitle: extra.cardTitle } : {}),
        });
        break;
      }
      case 'check_resolved': {
        const check = asRec(ev.result ?? payload.result ?? ev);
        const checkKind = String(check.kind ?? '');
        if (checkKind === 'probability' || checkKind === 'threshold') {
          const rate =
            checkKind === 'threshold'
              ? check.passed
                ? 100
                : 0
              : toNum(check.chance_percent, 50);
          out.push({
            type: 'check_resolved',
            attrName: String(check.attribute ?? ''),
            rate,
            ...(typeof check.roll_percent === 'number' ? { roll: check.roll_percent } : {}),
            success: Boolean(check.passed),
          });
        }
        break;
      }
      case 'run_ended': {
        const summary = asRec(ev.summary ?? payload.summary);
        const endingId = String(summary.ending ?? '');
        out.push({
          type: 'ending_reached',
          endingId,
          ...(extra?.endingTitle ? { title: extra.endingTitle } : {}),
          ...(extra?.endingCategory ? { category: extra.endingCategory } : {}),
        });
        break;
      }
    }
  }

  // Fallback check from CommandResult.resolution if slot resolution didn't emit a standalone event
  const resChecks = Array.isArray(result.resolution.checks) ? result.resolution.checks : [];
  if (!out.some((e) => e.type === 'check_resolved') && resChecks.length > 0) {
    const firstCheck = asRec(resChecks[0]);
    const checkKind = String(firstCheck.kind ?? '');
    if (checkKind === 'probability' || checkKind === 'threshold') {
      const rate =
        checkKind === 'threshold'
          ? firstCheck.passed
            ? 100
            : 0
          : toNum(firstCheck.chance_percent, 50);
      out.push({
        type: 'check_resolved',
        attrName: String(firstCheck.attribute ?? ''),
        rate,
        ...(typeof firstCheck.roll_percent === 'number'
          ? { roll: firstCheck.roll_percent }
          : {}),
        success: Boolean(firstCheck.passed),
      });
    }
  }

  const prevExposure = toNum(prevMap?.exposure?.total, 0);
  const nextExposure = toNum(nextMap?.exposure?.total, 0);
  if (prevMap && nextMap && nextExposure !== prevExposure) {
    out.push({
      type: 'exposure_delta',
      delta: nextExposure - prevExposure,
      before: prevExposure,
      after: nextExposure,
      ...(extra?.exposureMax !== undefined ? { max: extra.exposureMax } : {}),
    });
  }

  const prevMonth = prevMap?.month ?? 0;
  const nextMonth = nextMap?.month ?? 0;
  if (prevMonth > 0 && nextMonth > prevMonth) {
    out.push({
      type: 'month_advanced',
      fromMonth: prevMonth,
      toMonth: nextMonth,
      ...(nextMap?.worldStage
        ? { stageLabel: STAGE_LABELS[nextMap.worldStage] ?? nextMap.worldStage }
        : {}),
    });
  }

  return out;
}
