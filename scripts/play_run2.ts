/**
 * 第二局：这次主动塞暗牌进南天门（想试试崩解路线），看能不能撑到终局。
 */
import { createSession, ViewRequest } from '../src/core/index';

type AnyRec = Record<string, any>;

const toData = (v: unknown): AnyRec => {
  const o = v as { toViewData?: () => AnyRec };
  return o && typeof o.toViewData === 'function' ? o.toViewData() : ((v ?? {}) as AnyRec);
};

function main(): void {
  const session = createSession();
  session.submit({
    type: 'create_new_run',
    seed: 777,
    lineage: 'lineage.noble',
    faction: 'jiulv',
  });
  session.submit({ type: 'begin_first_month' });

  let lastMonth = 0;
  for (let guard = 0; guard < 500; guard += 1) {
    const map = toData(session.view(ViewRequest.MAP));
    const month = Number(map.month ?? 0);
    const phase = String(map.phase ?? '');
    if (month > 30) {
      console.log('—— 满 30 月');
      break;
    }

    if (month !== lastMonth) {
      lastMonth = month;
      const hand = toData(session.view(ViewRequest.HAND));
      const cards: AnyRec[] = Array.isArray(hand) ? (hand as unknown as AnyRec[]) : [];
      const dark = cards.find((c) => String(c.type ?? '') === 'dark');
      const action = cards.find((c) => String(c.type ?? '') === 'action');

      // 暗牌先塞南天门（塞一次 +2 暴露；爆开才有污染）
      if (dark) {
        session.submit({
          type: 'insert_dark',
          faction_id: 'nantianmen',
          position: 'top',
          card_instance_id: String(dark.instance_id ?? ''),
        });
      }
      // 行动牌放酒馆/书斋拿线索钱
      if (action) {
        for (const loc of (map.locations ?? []) as AnyRec[]) {
          if (loc.unlocked === false) continue;
          const slots: AnyRec[] = (loc.slots ?? []) as AnyRec[];
          const slot = slots.find((s) => s.available !== false);
          if (!slot) continue;
          const ok = session.submit({
            type: 'commit_location_action',
            location_id: String(loc.location_id ?? ''),
            slot_index: Number(slot.slot_index ?? 0),
            card_instance_id: String(action.instance_id ?? ''),
          });
          if (ok.ok) break;
        }
      }

      const factions: AnyRec[] = (map.factions ?? []) as AnyRec[];
      const brief = factions
        .map((f) => `${String(f.display_name ?? f.faction_id ?? '')}${String(f.pollution ?? '?')}`)
        .join(' ');
      const exposure = (map.exposure ?? {}) as AnyRec;
      console.log(
        `第 ${String(month).padStart(2)} 月 · 钱 ${String(map.money ?? '?')} · 理智 ${String(map.sanity ?? '?')} · 暴露 ${String(exposure.total ?? '?')} · ${brief}`,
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
    if (!st.ok) {
      console.log('事件失败', st.code);
      break;
    }
  }

  const fin = toData(session.view(ViewRequest.MAP));
  console.log('最终 月', fin.month, '阶段', fin.phase);
}

main();
