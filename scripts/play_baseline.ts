/** 真实基线：正确参数 + 正确读取支线/阶位，跑满 30 月，看非攻到底通不通。 */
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

  let myPerson = '';

  for (let guard = 0; guard < 800; guard += 1) {
    const map = toData(s.view(ViewRequest.MAP));
    const phase = String(map.phase ?? '');
    const month = Number(map.month ?? 0);
    if (month > 30) break;

    if (phase !== 'placement') {
      if (phase === 'month_report') {
        const next = s.submit({ type: 'begin_month' });
        if (!next.ok) {
          const log = toData(s.view(ViewRequest.EVENT_LOG)) as unknown as AnyRec[];
          console.log('本局结束 ·', next.code, '｜', JSON.stringify(Array.isArray(log) ? log[log.length - 1] : null).slice(0, 160));
          break;
        }
      } else {
        for (let i = 0; i < 3; i += 1) {
          if (!s.submit({ type: 'respond_month_event', response_id: 'decline' }).ok) break;
        }
      }
      continue;
    }

    const hand = toData(s.view(ViewRequest.HAND));
    const cards: AnyRec[] = Array.isArray(hand) ? hand : [];
    const actions = cards.filter((c) => String(c.type) === 'action');
    const persons = cards.filter((c) => String(c.type) === 'person');
    const darks = cards.filter((c) => String(c.type) === 'dark');
    const fv = toData(s.view(ViewRequest.FACTION, { factionId: 'yiti' }));
    const tier = String(fv.rank_tier_id ?? '?');
    const branches = (fv.rank_branches_current ?? []) as AnyRec[];
    const claim = String(fv.claim_branch_id ?? '');

    // 支线：有可领就领
    if (claim) {
      const done = s.submit({ type: 'complete_rank_branch', faction_id: 'yiti', branch_id: claim });
      if (!done.ok) console.log(`第 ${month} 月 · 领支线失败 ${done.code}`);
    }
    // 升阶
    const promote = s.submit({ type: 'promote_rank', faction_id: 'yiti' });
    if (!promote.ok && String(promote.code) !== 'RANK_REQUIREMENT_NOT_MET') {
      console.log(`第 ${month} 月 · 升阶 ${promote.code}`);
    }

    // 朱段要做的事：建产业 + 压制污染（乙，2026-11-29）
    if (String(fv.rank_tier_id) === 'vermilion') {
      const money = Number(map.money ?? 0);
      if (!fv.industry_active && money >= 50) {
        const r = s.submit({ type: 'manage_industry', faction_id: 'yiti', industry_id: 'industry.local' });
        if (r.ok) console.log(`第 ${month} 月 · 建产业`);
      }
      const sup = s.submit({ type: 'suppress_pollution', faction_id: 'yiti' });
      if (sup.ok) console.log(`第 ${month} 月 · 压制污染`);
    }

    // 拿人
    if (!myPerson && persons.length > 0) {
      const p0 = persons[0];
      if (p0) {
        myPerson = String(p0.instance_id);
        s.submit({ type: 'assign_person_to_faction', faction_id: 'yiti', card_instance_id: myPerson });
        console.log(`第 ${month} 月 · 拿到人`);
      }
    }
    // 练人 + 顶替
    if (myPerson) {
      s.submit({ type: 'train_person', person_instance_id: myPerson, training_id: 'read', faction_id: 'yiti' });
      const study = (((map.locations ?? []) as AnyRec[]).find((l) => String(l.location_id) === 'study')?.slots ?? []) as AnyRec[];
      const copy = study.find((x) => String(x.target_id).includes('copy') && x.available !== false);
      if (copy) {
        const sub = s.submit({ type: 'substitute_person', person_instance_id: myPerson, target_id: String(copy.target_id) });
        if (!sub.ok) console.log(`第 ${month} 月 · 顶替 ${sub.code}`);
      }
    }

    // 行动牌：抄录 / 接活 / 结交
    for (const card of actions) {
      // 朱阶没产业时先攒钱：不再买暗牌，优先接活
      const savingForIndustry = String(fv.rank_tier_id) === 'vermilion' && !fv.industry_active;
      const order = savingForIndustry
        ? ['escort', 'tavern', 'study', 'brothel']
        : ['tavern', 'study', 'brothel', 'escort', 'black_market'];
      let placed = false;
      for (const want of order) {
        const slots = (((map.locations ?? []) as AnyRec[]).find((l) => String(l.location_id) === want)?.slots ?? []) as AnyRec[];
        const prefer = want === 'study' ? 'copy' : want === 'brothel' ? 'befriend' : want === 'black_market' ? 'trade' : want === 'tavern' ? 'listen' : '';
        const slot = (prefer ? slots.find((x) => String(x.target_id).includes(prefer) && x.available !== false) : null) ?? slots.find((x) => x.available !== false);
        if (!slot) continue;
        const r = s.submit({ type: 'commit_location_action', location_id: want, slot_index: Number(slot.slot_index ?? 0), card_instance_id: String(card.instance_id ?? '') });
        if (r.ok) { placed = true; break; }
      }
      if (!placed) continue;
    }

    // 仓里还有暗牌（上限 3），手牌满 5 时基本是满仓
    const vaultEstimate = darks.length >= 5 ? 3 : Math.max(0, darks.length - 2);
    const score = (darks.length + vaultEstimate) * 10 + persons.length * 5;
    console.log(
      `第 ${String(month).padStart(2)} 月 · 阶 ${tier} · 支线 ${branches.filter((b) => b.completed === true).length}/${branches.length} · 钱 ${String(map.money ?? '?')} · 暗牌 ${darks.length} · 分 ${score}`,
    );
    if (score >= 90) {
      const decl = s.submit({ type: 'declare_non_attack' });
      console.log('非攻：', decl.ok ? JSON.stringify(decl.details ?? {}).slice(0, 240) : decl.code);
      if (decl.ok) break;
    }
    const end = s.submit({ type: 'end_month' });
    if (!end.ok) { console.log('结束失败', end.code); break; }
  }
}

main();
