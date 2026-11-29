/**
 * 改完之后再打一局非攻：这次会做支线、升阶、囤暗牌，再发非攻。
 */
import { createSession, ViewRequest } from '../src/core/index';

type AnyRec = Record<string, any>;
const toData = (v: unknown): AnyRec => {
  const o = v as { toViewData?: () => AnyRec };
  return o && typeof o.toViewData === 'function' ? o.toViewData() : ((v ?? {}) as AnyRec);
};

function main(): void {
  const session = createSession();
  session.submit({ type: 'create_new_run', seed: 2026, lineage: 'lineage.noble', faction: 'jiulv' });
  session.submit({ type: 'begin_first_month' });

  let lastMonth = 0;
  for (let guard = 0; guard < 800; guard += 1) {
    const map = toData(session.view(ViewRequest.MAP));
    const month = Number(map.month ?? 0);
    const phase = String(map.phase ?? '');
    if (month > 30) {
      console.log('满 30 月');
      break;
    }

    if (month !== lastMonth) {
      lastMonth = month;
      const hand = toData(session.view(ViewRequest.HAND));
      const cards: AnyRec[] = Array.isArray(hand) ? (hand as unknown as AnyRec[]) : [];
      const actions = cards.filter((c) => String(c.type) === 'action');
      const factions = (map.factions ?? []) as AnyRec[];

      // 1) 行动牌：书斋抄录囤暗牌，其次酒馆/镖局赚钱
      for (const card of actions) {
        const order = ['study', 'black_market', 'tavern', 'escort'];
        for (const want of order) {
          const loc = factions.length ? ((map.locations ?? []) as AnyRec[]).find(
            (l) => String(l.location_id) === want && l.unlocked !== false,
          ) : null;
          if (!loc) continue;
          const slots = (loc.slots ?? []) as AnyRec[];
          // 书斋要「抄录」，黑市要「交易」——别默认拿第一个槽
          const prefer = want === 'study' ? 'copy' : want === 'black_market' ? 'trade' : '';
          const slot =
            (prefer ? slots.find((s) => String(s.target_id ?? '').includes(prefer) && s.available !== false) : null) ??
            slots.find((s) => s.available !== false);
          if (!slot) continue;
          const r = session.submit({
            type: 'commit_location_action',
            location_id: String(loc.location_id),
            slot_index: Number(slot.slot_index ?? 0),
            card_instance_id: String(card.instance_id ?? ''),
          });
          if (r.ok) break;
        }
      }

      // 2) 支线：完成一条白阶支线（丙：白阶只要 1 条）
      for (const f of factions) {
        const fid = String(f.faction_id ?? '');
        if (!fid || f.unlocked === false) continue;
        session.submit({ type: 'complete_rank_branch', faction_id: fid, branch_id: `branch.${fid}.white.1` });
      }
      // 3) 升阶
      let promoted = '';
      for (const f of factions) {
        const fid = String(f.faction_id ?? '');
        if (!fid || f.unlocked === false) continue;
        const r = session.submit({ type: 'promote_rank', faction_id: fid });
        if (r.ok) promoted = fid;
      }
      // 4) 分数够了才发非攻（不够发 = 代行者死）
      const exposure = (map.exposure ?? {}) as AnyRec;
      const darks = cards.filter((c) => String(c.type) === 'dark').length;
      const persons = cards.filter((c) => String(c.type) === 'person').length;
      const items = cards.filter((c) => String(c.type) === 'item').length;
      const score = darks * 10 + persons * 5 + items * 5;
      if (score >= 90) {
        const decl = session.submit({ type: 'declare_non_attack' });
        console.log(
          `第 ${month} 月 · 分数 ${score} ≥ 90，发非攻：`,
          decl.ok ? JSON.stringify(decl.details ?? {}).slice(0, 240) : decl.code,
        );
        break;
      }

      console.log(
        `第 ${String(month).padStart(2)} 月 · 钱 ${String(map.money ?? '?')} · 暗牌 ${darks} · 分 ${score}/90 · 暴露 ${String(exposure.total ?? '?')} · 升阶 ${promoted || '-'}`,
      );
    }

    if (phase === 'placement') {
      const end = session.submit({ type: 'end_month' });
      if (!end.ok) {
        console.log('结束失败', end.code);
        break;
      }
      continue;
    }
    if (phase === 'month_report') {
      const next = session.submit({ type: 'begin_month' });
      if (!next.ok) {
        const log = toData(session.view(ViewRequest.EVENT_LOG)) as unknown as AnyRec[];
        const last = Array.isArray(log) ? log[log.length - 1] : null;
        console.log('本局结束 ·', next.code, '｜', JSON.stringify(last).slice(0, 200));
        break;
      }
      continue;
    }
    const st = session.submit({ type: 'respond_month_event', response_id: 'decline' });
    if (!st.ok) break;
  }

  const fin = toData(session.view(ViewRequest.MAP));
  console.log('最终 月', fin.month, '阶段', fin.phase);
}

main();
