/**
 * 完整链路（月份门版）：第2月青楼结交拿人 -> 练他 -> 他顶替抄录 -> 暗牌 -> 90 分发非攻。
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

  let myPerson = '';

  for (let guard = 0; guard < 900; guard += 1) {
    const map = toData(session.view(ViewRequest.MAP));
    const phase = String(map.phase ?? '');
    const month = Number(map.month ?? 0);
    if (month > 30) break;

    const hand = toData(session.view(ViewRequest.HAND));
    const cards: AnyRec[] = Array.isArray(hand) ? hand : [];
    const actions = cards.filter((c) => String(c.type) === 'action');
    const persons = cards.filter((c) => String(c.type) === 'person');
    const darks = cards.filter((c) => String(c.type) === 'dark');

    if (!myPerson && persons.length > 0) {
      const first = persons[0];
      if (first) {
        myPerson = String(first.instance_id);
        session.submit({ type: 'assign_person_to_faction', faction_id: 'jiulv', card_instance_id: myPerson });
        for (let i = 0; i < 3; i += 1) {
          const q = session.submit({ type: 'advance_person_quest', person_id: myPerson, faction_id: 'jiulv', path_index: 0 });
          if (!q.ok) console.log('支线失败', q.code);
        }
        console.log(`第 ${month} 月 · 拿到人 ${myPerson}`);
      }
    }

    if (myPerson && phase === 'placement') {
      const originFaction = String(((map.vision ?? {}) as AnyRec).origin_faction ?? 'yiti');
      const tr = session.submit({ type: 'train_person', person_instance_id: myPerson, training_id: 'read', faction_id: originFaction });
      if (!tr.ok) console.log(`第 ${month} 月 · 练人失败 ${tr.code}`);
    }

    const slotsOf = (locId: string): AnyRec[] =>
      (((map.locations ?? []) as AnyRec[]).find((l) => String(l.location_id) === locId)?.slots ?? []) as AnyRec[];

    if (myPerson && phase === 'placement') {
      const copy = slotsOf('study').find((s) => String(s.target_id).includes('copy') && s.available !== false);
      if (copy) {
        const sub = session.submit({ type: 'substitute_person', person_instance_id: myPerson, target_id: String(copy.target_id) });
        if (!sub.ok) console.log(`第 ${month} 月 · 顶替失败 ${sub.code} ${JSON.stringify(sub.details ?? {}).slice(0, 120)}`);
      }
    }

    for (const card of actions) {
      const order = ['black_market', 'study', 'escort', 'brothel', 'tavern'];
      for (const want of order) {
        const slots = slotsOf(want);
        const prefer = want === 'study' ? 'copy' : want === 'black_market' ? 'trade' : want === 'brothel' ? 'befriend' : '';
        const slot =
          (prefer ? slots.find((s) => String(s.target_id).includes(prefer) && s.available !== false) : null) ??
          slots.find((s) => s.available !== false);
        if (!slot) continue;
        const r = session.submit({
          type: 'commit_location_action',
          location_id: want,
          slot_index: Number(slot.slot_index ?? 0),
          card_instance_id: String(card.instance_id ?? ''),
        });
        if (r.ok) break;
      }
    }

    for (const f of ((map.factions ?? []) as AnyRec[])) {
      const fid = String(f.faction_id ?? '');
      if (!fid || f.unlocked === false) continue;
      session.submit({ type: 'complete_rank_branch', faction_id: fid, branch_id: `branch.${fid}.white.1` });
      session.submit({ type: 'promote_rank', faction_id: fid });
    }

    const vaultGuess = Math.min(3, Math.max(0, darks.length - 2));
    const score = (darks.length + vaultGuess) * 10 + persons.length * 5;
    if (phase === 'placement') {
      console.log(
        `第 ${String(month).padStart(2)} 月 · 钱 ${String(map.money ?? '?')} · 暗牌 ${darks.length} · 人 ${persons.length} · 分 ${score}/90`,
      );
      if (score >= 90) {
        const decl = session.submit({ type: 'declare_non_attack' });
        console.log('非攻：', decl.ok ? JSON.stringify(decl.details ?? {}).slice(0, 320) : decl.code);
        break;
      }
      const end = session.submit({ type: 'end_month' });
      if (!end.ok) break;
      continue;
    }
    if (phase === 'month_report') {
      const next = session.submit({ type: 'begin_month' });
      if (!next.ok) {
        const log = toData(session.view(ViewRequest.EVENT_LOG)) as unknown as AnyRec[];
        console.log('本局结束 ·', next.code, '｜', JSON.stringify(Array.isArray(log) ? log[log.length - 1] : null).slice(0, 200));
        break;
      }
      continue;
    }
    for (let i = 0; i < 3; i += 1) {
      if (!session.submit({ type: 'respond_month_event', response_id: 'decline' }).ok) break;
    }
  }

  const fin = toData(session.view(ViewRequest.MAP));
  console.log('最终 月', fin.month, '阶段', fin.phase);
}

main();
