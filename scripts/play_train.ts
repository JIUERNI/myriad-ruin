/** 抓一个人物 -> 练他 -> 让他顶替抄录。验证「人物跟主角同一套修炼」。 */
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

  let personId = '';
  for (let month = 1; month <= 10; month += 1) {
    const map = toData(session.view(ViewRequest.MAP));
    const hand = toData(session.view(ViewRequest.HAND));
    const cards: AnyRec[] = Array.isArray(hand) ? (hand as unknown as AnyRec[]) : [];
    const actions = cards.filter((c) => String(c.type) === 'action');
    const persons = cards.filter((c) => String(c.type) === 'person');
    personId = String(persons[0]?.instance_id ?? personId);

    // 每人每月先练一次（智力优先，让抄录过得去）
    if (personId) {
      const train = session.submit({
        type: 'train_person',
        person_instance_id: personId,
        training_id: 'read',
        faction_id: 'jiulv',
      });
      console.log(`第 ${month} 月 · 练人物 ${personId}：`, train.ok, train.ok ? JSON.stringify(train.details ?? {}).slice(0, 140) : train.code);
    }

    // 行动牌：青楼结交（找人）> 酒馆赚钱 > 书斋抄录
    for (const card of actions) {
      const order = personId ? ['tavern', 'escort', 'study'] : ['brothel', 'tavern', 'escort'];
      for (const want of order) {
        const loc = ((map.locations ?? []) as AnyRec[]).find(
          (l) => String(l.location_id) === want && l.unlocked !== false,
        );
        if (!loc) continue;
        const slots = (loc.slots ?? []) as AnyRec[];
        const prefer = want === 'brothel' ? 'befriend' : want === 'study' ? 'copy' : '';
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

    const end = session.submit({ type: 'end_month' });
    if (!end.ok) break;
    for (let i = 0; i < 3; i += 1) {
      if (!session.submit({ type: 'respond_month_event', response_id: 'decline' }).ok) break;
    }
    const next = session.submit({ type: 'begin_month' });
    if (!next.ok) {
      console.log('局终：', next.code);
      break;
    }
  }
}

main();
