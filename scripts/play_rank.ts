/** 用正确参数（lineage_id/faction_id）重跑：支线领取 -> 升阶 -> 拿人 -> 非攻。 */
import { createSession, ViewRequest } from '../src/core/index';

type AnyRec = Record<string, any>;
const toData = (v: unknown): AnyRec => {
  const o = v as { toViewData?: () => AnyRec };
  return o && typeof o.toViewData === 'function' ? o.toViewData() : ((v ?? {}) as AnyRec);
};

function main(): void {
  const s = createSession();
  s.submit({ type: 'create_new_run', seed: 2026, lineage_id: 'lineage.noble', faction_id: 'yiti' });
  s.submit({ type: 'begin_first_month' });

  for (let guard = 0; guard < 600; guard += 1) {
    const map = toData(s.view(ViewRequest.MAP));
    const phase = String(map.phase ?? '');
    const month = Number(map.month ?? 0);
    if (month > 30) break;

    if (phase === 'placement') {
      const fv = toData(s.view(ViewRequest.FACTION, { factionId: 'yiti' }));
      const rank = (fv.rank ?? {}) as AnyRec;
      const lines: string[] = [];
      lines.push(`阶 ${String(rank.tier_id ?? '?')} ${String(rank.completed ?? 0)}/${String(rank.required ?? 0)}`);
      if (rank.claim_branch_id) {
        const done = s.submit({ type: 'complete_rank_branch', faction_id: 'yiti', branch_id: String(rank.claim_branch_id) });
        lines.push(`领支线 ${String(rank.claim_branch_id)} ${done.ok ? 'ok' : String(done.code)}`);
      }
      if (rank.can_promote) {
        const up = s.submit({ type: 'promote_rank', faction_id: 'yiti' });
        lines.push(`升阶 ${up.ok ? 'ok' : String(up.code)}`);
      }
      console.log(`第 ${String(month).padStart(2)} 月 · ${lines.join(' · ')}`);
      const end = s.submit({ type: 'end_month' });
      if (!end.ok) break;
      continue;
    }
    if (phase === 'month_report') {
      const next = s.submit({ type: 'begin_month' });
      if (!next.ok) {
        const log = toData(s.view(ViewRequest.EVENT_LOG)) as unknown as AnyRec[];
        console.log('本局结束 ·', next.code, '｜', JSON.stringify(Array.isArray(log) ? log[log.length - 1] : null).slice(0, 160));
        break;
      }
      continue;
    }
    for (let i = 0; i < 3; i += 1) {
      if (!s.submit({ type: 'respond_month_event', response_id: 'decline' }).ok) break;
    }
  }
}

main();
