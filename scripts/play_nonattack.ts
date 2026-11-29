/**
 * 打非攻：攒暗牌 → 升阶 → 发非攻。看看这条路到底通不通。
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
  let darks = 0;
  let declares = 0;
  for (let guard = 0; guard < 600; guard += 1) {
    const map = toData(session.view(ViewRequest.MAP));
    const month = Number(map.month ?? 0);
    const phase = String(map.phase ?? '');
    if (month > 30) {
      console.log('满 30 月仍未非攻');
      break;
    }

    if (month !== lastMonth) {
      lastMonth = month;
      const hand = toData(session.view(ViewRequest.HAND));
      const cards: AnyRec[] = Array.isArray(hand) ? (hand as unknown as AnyRec[]) : [];
      darks = cards.filter((c) => String(c.type) === 'dark').length;
      const actions = cards.filter((c) => String(c.type) === 'action');

      // 书斋抄录优先（唯一稳定的暗牌来源），其次黑市买消息 / 交易
      const order = ['scriptorium', 'black_market', 'tavern', 'escort'];
      for (const card of actions) {
        let placed = false;
        for (const want of order) {
          const loc = ((map.locations ?? []) as AnyRec[]).find(
            (l) => String(l.location_id) === want && l.unlocked !== false,
          );
          if (!loc) continue;
          const slot = ((loc.slots ?? []) as AnyRec[]).find((s) => s.available !== false);
          if (!slot) continue;
          const r = session.submit({
            type: 'commit_location_action',
            location_id: String(loc.location_id),
            slot_index: Number(slot.slot_index ?? 0),
            card_instance_id: String(card.instance_id ?? ''),
          });
          if (r.ok) {
            placed = true;
            break;
          }
        }
        if (!placed) break;
      }

      // 钱够了就升阶（非攻要求顶层）
      const factions = (map.factions ?? []) as AnyRec[];
      for (const f of factions) {
        const fid = String(f.faction_id ?? '');
        if (!fid || f.unlocked === false) continue;
        session.submit({ type: 'promote_rank', faction_id: fid });
      }

      // 手上有暗牌就试着发非攻
      const declaration = session.submit({ type: 'declare_non_attack' });
      if (declaration.ok) {
        declares += 1;
        console.log(`第 ${month} 月 · 非攻发动成功！`, JSON.stringify(declaration.details ?? {}).slice(0, 200));
        break;
      }
      const why = String(declaration.code ?? '');
      const exposure = (map.exposure ?? {}) as AnyRec;
      const pol = factions
        .map((f) => `${String(f.faction_id)}:${String(f.pollution ?? 0)}`)
        .join(' ');
      console.log(
        `第 ${String(month).padStart(2)} 月 · 钱 ${String(map.money ?? '?')} · 暗牌 ${darks} · 暴露 ${String(exposure.total ?? '?')} · ${pol} · 非攻:${why || 'ok'}`,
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
  console.log('最终 月', fin.month, '阶段', fin.phase, '｜非攻发动次数', declares);
}

main();
