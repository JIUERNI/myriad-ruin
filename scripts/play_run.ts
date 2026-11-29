/**
 * 自己打一局：驱动 core session，按「能放就放、事件一律回避」的土办法走。
 * 只是为了看这局能撑多久、死在哪。
 */
import { createSession, ViewRequest } from '../src/core/index';

type AnyRec = Record<string, any>;

const toData = (v: unknown): AnyRec => {
  const o = v as { toViewData?: () => AnyRec };
  return o && typeof o.toViewData === 'function' ? o.toViewData() : ((v ?? {}) as AnyRec);
};

function main(): void {
  const session = createSession();
  const created = session.submit({
    type: 'create_new_run',
    seed: 4242,
    lineage: 'lineage.noble',
    faction: 'jiulv',
  });
  if (!created.ok) {
    console.log('开局失败', created.code);
    return;
  }
  session.submit({ type: 'begin_first_month' });

  let lastMonthSeen = 0;
  for (let guard = 0; guard < 400; guard += 1) {
    const map = toData(session.view(ViewRequest.MAP));
    const phase = String(map.phase ?? '');
    const month = Number(map.month ?? 0);
    if (month > 30) {
      console.log('—— 满 30 月，收手');
      break;
    }
    if (month !== lastMonthSeen) {
      lastMonthSeen = month;
      const hand = toData(session.view(ViewRequest.HAND));
      const cards: AnyRec[] = Array.isArray(hand)
        ? (hand as unknown as AnyRec[])
        : ((hand.cards ?? []) as AnyRec[]);
      const locations: AnyRec[] = (map.locations ?? []) as AnyRec[];
      let placed = 0;

      for (const card of cards) {
        if (String(card.type ?? '') !== 'action') continue;
        const cardId = String(card.instance_id ?? '');
        if (!cardId) continue;
        let done = false;
        for (const loc of locations) {
          if (loc.unlocked === false) continue;
          const locId = String(loc.location_id ?? '');
          const slots: AnyRec[] = (loc.slots ?? []) as AnyRec[];
          for (const slot of slots) {
            if (slot.available === false) continue;
            const ok = session.submit({
              type: 'commit_location_action',
              location_id: locId,
              slot_index: Number(slot.slot_index ?? 0),
              card_instance_id: cardId,
            });
            if (ok.ok) {
              placed += 1;
              done = true;
              break;
            }
          }
          if (done) break;
        }
      }

      const attrs = (map.attributes ?? {}) as AnyRec;
      const exposure = (map.exposure ?? {}) as AnyRec;
      console.log(
        `第 ${String(month).padStart(2)} 月 · 放 ${placed} 张 · 钱 ${String(map.money ?? '?')} · 理智 ${String(map.sanity ?? '?')}/10 · 暴露 ${String(exposure.total ?? '?')}/90 · 体${String(attrs.physique ?? '?')} 智${String(attrs.intelligence ?? '?')} 仙${String(attrs.immortal_art ?? '?')} 声${String(attrs.reputation ?? '?')}`,
      );
    }

    if (phase === 'placement') {
      const end = session.submit({ type: 'end_month' });
      if (!end.ok) {
        console.log('结束失败', end.code, JSON.stringify(end.details ?? {}).slice(0, 120));
        break;
      }
      continue;
    }
    if (phase === 'month_report') {
      const next = session.submit({ type: 'begin_month' });
      if (!next.ok) {
        console.log('进下月失败 · 月', month, '·', next.code, JSON.stringify(next.details ?? {}).slice(0, 200));
        break;
      }
      continue;
    }
    if (phase.includes('event')) {
      const st = session.submit({ type: 'respond_month_event', response_id: 'decline' });
      if (!st.ok) {
        console.log('事件回避失败', st.code);
        break;
      }
      continue;
    }
    console.log('停在阶段:', phase);
    break;
  }

  const fin = toData(session.view(ViewRequest.MAP));
  console.log('\n最终: 月', fin.month, '阶段', fin.phase);
  const log = toData(session.view(ViewRequest.EVENT_LOG));
  const events: AnyRec[] = (log.events ?? []) as AnyRec[];
  console.log('事件条数', events.length, '｜最后几条:');
  for (const e of events.slice(-8)) {
    console.log('  ·', String(e.kind ?? e.type ?? ''), JSON.stringify(e.details ?? {}).slice(0, 100));
  }
}

main();
