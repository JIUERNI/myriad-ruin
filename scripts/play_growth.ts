/**
 * 打非攻（第四版）：先把人物养起来（选智+1 的路），再让他们替你抄录。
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
  for (let guard = 0; guard < 900; guard += 1) {
    const map = toData(session.view(ViewRequest.MAP));
    const month = Number(map.month ?? 0);
    const phase = String(map.phase ?? '');
    if (month > 30) break;

    if (month !== lastMonth) {
      lastMonth = month;
      const hand = toData(session.view(ViewRequest.HAND));
      const cards: AnyRec[] = Array.isArray(hand) ? (hand as unknown as AnyRec[]) : [];
      const actions = cards.filter((c) => String(c.type) === 'action');
      const people = cards.filter((c) => String(c.type) === 'person');
      const factions = (map.factions ?? []) as AnyRec[];
      const factionId = String(factions[0]?.faction_id ?? 'jiulv');

      // 1) 派出去 + 养成（选智+1 的那条路，让智力够抄录）
      for (const person of people) {
        const pid = String(person.instance_id ?? '');
        if (!pid) continue;
        session.submit({ type: 'assign_person_to_faction', faction_id: factionId, card_instance_id: pid });
        for (let stage = 0; stage < 3; stage += 1) {
          session.submit({ type: 'advance_person_quest', person_id: pid, faction_id: factionId, path_index: 0 });
        }
      }

      // 2) 人物顶替抄录
      const study = ((map.locations ?? []) as AnyRec[]).find(
        (l) => String(l.location_id) === 'study' && l.unlocked !== false,
      );
      const copySlot = study
        ? ((study.slots ?? []) as AnyRec[]).find(
            (s) => String(s.target_id ?? '').includes('copy') && s.available !== false,
          )
        : null;
      let subs = 0;
      if (copySlot) {
        for (const person of people) {
          const pid = String(person.instance_id ?? '');
          if (!pid) continue;
          const r = session.submit({
            type: 'substitute_person',
            person_instance_id: pid,
            target_id: String(copySlot.target_id ?? ''),
          });
          if (r.ok) subs += 1;
        }
      }

      // 3) 行动牌：有钱黑市，没钱接活
      for (const card of actions) {
        const money = Number(map.money ?? 0);
        const order = money >= 3 ? ['black_market', 'study', 'escort'] : ['escort', 'tavern', 'study'];
        for (const want of order) {
          const loc = ((map.locations ?? []) as AnyRec[]).find(
            (l) => String(l.location_id) === want && l.unlocked !== false,
          );
          if (!loc) continue;
          const slots = (loc.slots ?? []) as AnyRec[];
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

      // 4) 升阶
      for (const f of factions) {
        const fid = String(f.faction_id ?? '');
        if (!fid || f.unlocked === false) continue;
        session.submit({ type: 'complete_rank_branch', faction_id: fid, branch_id: `branch.${fid}.white.1` });
        session.submit({ type: 'promote_rank', faction_id: fid });
      }

      const darks = cards.filter((c) => String(c.type) === 'dark').length;
      const score = darks * 10 + people.length * 5;
      const exposure = (map.exposure ?? {}) as AnyRec;
      console.log(
        `第 ${String(month).padStart(2)} 月 · 钱 ${String(map.money ?? '?')} · 暗牌 ${darks} · 人物 ${people.length} · 顶替 ${subs} · 分 ${score}/90 · 暴露 ${String(exposure.total ?? '?')}`,
      );
      if (score >= 90) {
        const decl = session.submit({ type: 'declare_non_attack' });
        console.log('非攻：', decl.ok ? JSON.stringify(decl.details ?? {}).slice(0, 260) : decl.code);
        break;
      }
    }

    if (phase === 'placement') {
      const end = session.submit({ type: 'end_month' });
      if (!end.ok) break;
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
