import type { MonthReportViewDTO } from '../screens/types';
import { t } from '../../i18n';
import {
  asRecord,
  asRecordArray,
  asStringArray,
  bi,
  formatPublicEvent,
  toNum,
  toStr,
  translateAttributeName,
  translateCardName,
  translateEndingName,
  translateEventName,
  translateFactionName,
  translateOutcome,
  translateResourceLabel,
  translateTargetDisplay,
} from './shared';

export interface AdaptMonthReportInput {
  month: Record<string, unknown>;
  map?: Record<string, unknown>;
  eventLog?: Record<string, unknown>[];
}

function toEndingCategory(rawCategory: string): 'victory' | 'pseudo' | 'defeat' {
  if (rawCategory === 'victory' || rawCategory === 'win') return 'victory';
  if (rawCategory === 'pseudo' || rawCategory === 'pseudo_victory' || rawCategory === 'retire') {
    return 'pseudo';
  }
  return 'defeat';
}

function formatDeltaText(before: number, after: number): string {
  const diff = after - before;
  if (diff > 0) return `+${diff}`;
  if (diff < 0) return `${diff}`;
  return '±0';
}

export function adaptMonthReport(input: AdaptMonthReportInput): MonthReportViewDTO {
  const { month, map, eventLog } = input;
  const monthNum = toNum(month.month, 1);
  const summary = asRecord(month.summary);
  const report = asRecord(month.report);
  const deltas = asRecord(summary.deltas);
  const moneyDelta = asRecord(deltas.money);
  const exposureDelta = asRecord(deltas.exposure);
  const sanityDelta = asRecord(deltas.sanity);
  const attrDeltas = asRecord(deltas.attributes);
  const interest = asRecord(month.interest);
  const evidence = asRecord(month.evidence);
  const endingView = asRecord(month.ending_view);
  const runEnded = month.run_ended === true && toStr(month.ending).length > 0;

  const currentMoney = toNum(moneyDelta.after, toNum(map?.money, 0));
  const moneyBefore = toNum(moneyDelta.before, currentMoney);
  const exposureAfter = toNum(exposureDelta.after, toNum(asRecord(map?.exposure).total, 0));
  const exposureBefore = toNum(exposureDelta.before, exposureAfter);

  const resourceDeltas: NonNullable<MonthReportViewDTO['resourceDeltas']> = [
    {
      label: translateResourceLabel('money'),
      before: moneyBefore,
      after: currentMoney,
      deltaText: formatDeltaText(moneyBefore, currentMoney),
      danger: currentMoney < moneyBefore,
    },
    {
      label: translateResourceLabel('exposure'),
      before: exposureBefore,
      after: exposureAfter,
      deltaText: formatDeltaText(exposureBefore, exposureAfter),
      danger: exposureAfter > exposureBefore,
    },
  ];

  if (Object.keys(sanityDelta).length > 0 || map?.sanity !== undefined) {
    const sanityAfter = toNum(sanityDelta.after, toNum(map?.sanity, 0));
    const sanityBefore = toNum(sanityDelta.before, sanityAfter);
    resourceDeltas.push({
      label: translateResourceLabel('sanity'),
      before: sanityBefore,
      after: sanityAfter,
      deltaText: formatDeltaText(sanityBefore, sanityAfter),
      danger: sanityAfter < sanityBefore,
    });
  }

  for (const [attrKey, rawPair] of Object.entries(attrDeltas)) {
    const pair = asRecord(rawPair);
    const before = toNum(pair.before, 0);
    const after = toNum(pair.after, before);
    resourceDeltas.push({
      label: translateAttributeName(attrKey),
      before,
      after,
      deltaText: formatDeltaText(before, after),
      danger: after < before,
    });
  }

  const decisions: string[] = [];
  for (const rd of resourceDeltas) {
    if (rd.after !== rd.before) {
      decisions.push(`${rd.label}：${rd.before} → ${rd.after}（${rd.deltaText}）`);
    }
  }

  for (const res of asRecordArray(summary.resolutions)) {
    const targetId = toStr(res.target_id);
    const labelKey = toStr(res.target_label_key);
    const label = translateTargetDisplay(targetId, labelKey);
    const outcome = translateOutcome(toStr(res.outcome, 'resolved'));
    const effects = asStringArray(res.effect_texts);
    const detail = effects.length > 0 ? effects.join('、') : outcome;
    decisions.push(`${label}：${detail}`);
  }

  for (const evResp of asRecordArray(summary.event_responses)) {
    const evName = translateEventName(
      toStr(evResp.event_id),
      toStr(evResp.event_name),
    );
    const outcome = translateOutcome(
      toStr(evResp.outcome, toStr(evResp.response_id)),
    );
    decisions.push(
      bi(`事件【${evName}】：${outcome}`, `Event "${evName}": ${outcome}`),
    );
  }

  for (const darkEv of asRecordArray(summary.dark_events)) {
    const facName = translateFactionName(toStr(darkEv.faction_id));
    const cardName = toStr(darkEv.card_name) || bi('暗牌', 'Dark Card');
    const pol = toNum(darkEv.pollution, 0);
    const discText = darkEv.discovered === true ? bi('（行迹已暴露）', ' (discovered)') : '';
    decisions.push(
      bi(
        `暗牌【${cardName}】于【${facName}】引爆，污染 +${pol}${discText}`,
        `Dark card "${cardName}" detonated in ${facName} (+${pol} pollution${discText})`,
      ),
    );
  }

  for (const clue of asRecordArray(summary.clues)) {
    const facName = translateFactionName(toStr(clue.faction_id));
    const flawText = toStr(clue.flaw_text);
    decisions.push(
      flawText.length > 0
        ? bi(`查明【${facName}】破绽：${flawText}`, `Discovered ${facName} flaw: ${flawText}`)
        : bi(`获得【${facName}】相关线索`, `Gained clue for ${facName}`),
    );
  }

  if (decisions.length === 0) {
    decisions.push(bi('本月未有额外落子或变动记录。', 'No additional actions recorded this month.'));
  }

  const factionMoves = asRecordArray(summary.faction_moves).map((fm) => {
    const factionId = toStr(fm.faction_id);
    const rawCardName = toStr(fm.card_name);
    const cardName = rawCardName
      ? rawCardName.includes('.')
        ? translateCardName(rawCardName)
        : rawCardName
      : bi('常规举措', 'Routine Action');
    const forecast = toStr(fm.forecast);
    const collapsed = fm.collapsed === true;
    return {
      factionName: translateFactionName(factionId),
      summary: collapsed
        ? bi('势力已倾覆瓦解', 'Faction collapsed')
        : forecast.length > 0
          ? bi(`明牌【${cardName}】· ${forecast}`, `Face-up "${cardName}" · ${forecast}`)
          : bi(`明牌【${cardName}】已结算`, `Face-up "${cardName}" resolved`),
      alertDelta: collapsed ? bi('倾覆', 'Collapsed') : undefined,
    };
  });

  const interestDue = toNum(interest.amount, 15);
  const paidThisMonth = toNum(interest.last_paid_month, -1) === monthNum;
  const retireRequested = interest.retire_requested === true;

  const rawEvents = eventLog ?? [];
  const logEntries = rawEvents.slice(-12).map((ev) => formatPublicEvent(ev));

  let ending: MonthReportViewDTO['ending'];
  if (runEnded) {
    const endingId = toStr(endingView.id, toStr(month.ending));
    const bodyText = toStr(endingView.body);
    const paras = bodyText
      .split('\n')
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    ending = {
      id: endingId,
      category: toEndingCategory(toStr(endingView.category)),
      outcomeName: translateEndingName(endingId, toStr(endingView.outcome_name)),
      title: toStr(endingView.title) || translateEndingName(endingId),
      epilogue: t(toStr(endingView.epilogue)),
      body:
        paras.length > 0
          ? paras
          : [bodyText || bi('尘埃落定，此局已终。', 'The dust settles. This run has ended.')],
    };
  }

  return {
    month: monthNum,
    isEnding: runEnded,
    ending,
    decisions,
    resourceDeltas,
    factionMoves,
    ledger: {
      moneyStart: moneyBefore,
      moneyEnd: currentMoney,
      interestDue,
      interestPaid: paidThisMonth,
      exposureEnd: exposureAfter,
      canPayInterest: interest.active === true && !paidThisMonth && currentMoney >= interestDue,
      canRetire: interest.can_retire === true && !retireRequested,
    },
    evidenceCount: toNum(evidence.count, toNum(report.evidence_count, 0)),
    eventLog: logEntries,
  };
}

