import { gameData } from '../../data';
import { getLocale, t } from '../../i18n';
import type {
  FactionActionSectionDTO,
  FactionDetailViewDTO,
  PersonnelEntryDTO,
} from '../screens/types';
import {
  FACTION_META_MAP,
  adaptCard,
  asRecord,
  asRecordArray,
  asStringArray,
  bi,
  toNum,
  toStr,
  translateBranchName,
  translateFactionName,
  translateRankTierName,
  translateStance,
} from './shared';

export interface AdaptFactionDetailInput {
  faction: Record<string, unknown>;
  hand: Record<string, unknown>[];
  map: Record<string, unknown>;
}

/**
 * 势力名册：优先取已派驻的人；没有派驻时把该势力名下的九人先摆出来。
 * 人物录与势力页共用一份口径。
 */
export function buildPersonnelEntries(
  faction: Record<string, unknown>,
  factionId: string,
): PersonnelEntryDTO[] {
  const meta = FACTION_META_MAP[factionId] ?? FACTION_META_MAP.yiti!;
  const questPersonId = toStr(faction.person_quest_person_id);
  const canAdvanceQuest = faction.can_advance_person_quest === true;

  const build = (ids: string[]): PersonnelEntryDTO[] =>
    ids.map((id) => {
      const def = gameData.cardsById.get(id);
      const metaObj = def ? asRecord(def.metadata) : {};
      const profile = def ? asRecord(def.type_profile) : {};
      const demand = asRecord(profile.demand);
      const rawName = toStr(metaObj.display_name, bi('派驻人手', 'Agent'));
      const role = toStr(metaObj.display_text, bi('派驻人物', 'Assigned Personnel'));
      const rawPaths = asStringArray(metaObj.paths);
      const pathBranches = asRecordArray(profile.path_branches);
      const paths = (rawPaths.length > 0 ? rawPaths : pathBranches.map((p) => toStr(p.name)))
        .filter((p) => p.length > 0)
        .map((p) => t(p));
      const isSelected = id === questPersonId;
      return {
        id,
        name: t(rawName),
        role: t(role),
        status: (isSelected && canAdvanceQuest ? 'selected' : 'available') as
          | 'available'
          | 'used'
          | 'selected',
        portraitCardId: id,
        factionId: meta.factionId,
        paths,
        pathIndex: isSelected ? 0 : 0,
        demand: t(toStr(demand.description)),
      };
    });

  const assigned = build(asStringArray(faction.personnel));
  if (assigned.length > 0) return assigned;

  const roster: string[] = [];
  for (const [cardId, def] of gameData.cardsById) {
    if (def.type !== 'person') continue;
    const profile = asRecord(def.type_profile);
    const branchFactions = asRecordArray(profile.path_branches)
      .map((b) => toStr(b.target_faction))
      .filter((f) => f.length > 0);
    if (branchFactions.includes(factionId) || cardId.includes(`.${factionId}.`)) {
      roster.push(cardId);
    }
  }
  return build(roster);
}

export function adaptFactionDetail(input: AdaptFactionDetailInput): FactionDetailViewDTO {
  const { faction, hand, map } = input;
  const factionId = toStr(faction.faction_id, 'yiti');
  const meta = FACTION_META_MAP[factionId] ?? FACTION_META_MAP.yiti!;
  const actions = asRecord(faction.actions);
  const sanctum = asRecord(faction.sanctum);
  const industry = asRecord(faction.industry);
  const faceUpRaw = asRecord(faction.face_up);
  const investedRaw = asRecord(faction.non_attack_invested);
  const investedDark = toNum(investedRaw.dark, 0);
  const investedPerson = toNum(investedRaw.person, 0);
  const investedItem = toNum(investedRaw.item, 0);

  const visibleUntilMonth = toNum(faction.visible_until_month, 0);
  const visionSource = toStr(faction.vision_source);
  const visionText =
    visionSource === 'origin'
      ? bi('出身本源 · 常驻视野', 'Origin Faction · Permanent Vision')
      : visibleUntilMonth > 0
        ? t('线索可见，维持到第 %d 月', visibleUntilMonth)
        : t('未解锁');

  const rawFlaws = asStringArray(faction.flaws);
  const flawTotal = toNum(faction.flaw_total, 3);
  const flaws: Array<{ label: string; found: boolean }> = [];
  for (let i = 0; i < flawTotal; i++) {
    const label = rawFlaws[i];
    flaws.push({
      label: label && label.length > 0 ? label : bi(`破绽 ${i + 1}`, `Flaw ${i + 1}`),
      found: Boolean(label && label.length > 0),
    });
  }

  const faceUpCard = adaptCard(
    Object.keys(faceUpRaw).length > 0
      ? faceUpRaw
      : {
          definition_id: `${factionId}.face_up.none`,
          type: 'faction_face_up',
          display_name: bi('本月明牌待翻', 'Pending Face-Up'),
          display_text: bi('尚未抽启当月明牌。', 'Monthly face-up card not drawn yet.'),
        },
    meta.factionId,
  );
  const forecastZh = toStr(faceUpRaw.forecast, '');
  const forecastEn = toStr(faceUpRaw.forecast_en, '');
  const forecastFallback = toStr(
    asRecord(faction.preview).forecast,
    bi('下月预告尚不明朗', 'Next month forecast unclear'),
  );
  const forecastText =
    getLocale() === 'en' && forecastEn.length > 0
      ? forecastEn
      : forecastZh.length > 0
        ? forecastZh
        : forecastFallback;

  const personnel = buildPersonnelEntries(faction, factionId);

  const branches = asRecordArray(faction.rank_branches_current);
  const firstPendingBranch = branches.find((b) => b.completed !== true);
  const branchId = toStr(faction.claim_branch_id, toStr(firstPendingBranch?.branch_id));
  const branchName = branchId
    ? toStr(firstPendingBranch?.display_name) || translateBranchName(branchId)
    : '';
  const targetFactionId = toStr(actions.target_faction_id, toStr(faction.contest_target_id));
  const targetName = targetFactionId
    ? translateFactionName(targetFactionId)
    : bi('敌对势力', 'Rival Faction');
  const rankLabel = translateRankTierName(
    toStr(faction.rank_tier_id, 'white'),
    toStr(faction.rank_name),
  );

  const cards = hand.map((raw) => adaptCard(raw));
  const hasDarkInHand = cards.some((c) => c.cardType === 'dark');
  const collapsed = faction.collapsed === true;
  const darkInsertUnlocked = faction.dark_insert_unlocked !== false;
  const darkInsertMinMonth = toNum(faction.dark_insert_min_month, 4);
  const darkInsertsThisMonth = toNum(faction.dark_inserts_this_month, 0);
  const darkInsertLimit = toNum(faction.dark_insert_limit, 1);
  const pendingDarkCount = toNum(faction.pending_dark_count, 0);

  let canInsertDark = true;
  let darkInsertReason: string | undefined;
  if (collapsed) {
    canInsertDark = false;
    darkInsertReason = bi('势力已倾覆，无法植入', 'Faction collapsed');
  } else if (!darkInsertUnlocked) {
    canInsertDark = false;
    darkInsertReason = bi(`第 ${darkInsertMinMonth} 月起开放`, `Unlocks Month ${darkInsertMinMonth}`);
  } else if (darkInsertsThisMonth >= darkInsertLimit) {
    canInsertDark = false;
    darkInsertReason = bi('本月已植入', 'Monthly quota used');
  } else if (pendingDarkCount > 0) {
    canInsertDark = false;
    darkInsertReason = bi('队列已有待爆暗牌', 'Pending dark card already queued');
  } else if (!hasDarkInHand) {
    canInsertDark = false;
    darkInsertReason = bi('手牌无暗牌', 'No dark card in hand');
  }

  const subMenuSections: FactionActionSectionDTO[] = [
    {
      id: 'rank',
      title: bi('阶位晋升与内务', 'Rank & Affairs'),
      kicker: bi(`当前阶位 · ${rankLabel}`, `TIER // ${rankLabel}`),
      actions: [
        {
          id: 'promote_rank',
          label: bi('晋升势力阶位', 'Promote Faction Rank'),
          desc:
            faction.max_tier_reached === true
              ? bi('已臻本势力最高阶位。', 'Maximum tier reached.')
              : bi(
                  `已完成分支 ${toNum(faction.rank_completed_current, 0)}/${toNum(faction.rank_required_current, 0)}。`,
                  `Completed branches ${toNum(faction.rank_completed_current, 0)}/${toNum(faction.rank_required_current, 0)}.`,
                ),
          enabled: faction.can_promote === true,
          disabledReason:
            faction.max_tier_reached === true
              ? bi('已满阶', 'Max Tier')
              : bi('条件未足', 'Requirements Unmet'),
          intent: { type: 'promote_rank', factionId },
        },
        {
          id: 'complete_rank_branch',
          label: bi('完成当前阶位支线', 'Complete Rank Branch'),
          desc: branchName
            ? bi(`提交支线：${branchName}`, `Submit branch: ${branchName}`)
            : bi('当前阶位无可领支线。', 'No branch available for current tier.'),
          enabled: faction.can_complete_branch === true && branchId.length > 0,
          disabledReason: bi('条件未足', 'Requirements Unmet'),
          intent: { type: 'complete_rank_branch', factionId, branchId },
        },
        {
          id: 'commit_faction_intel',
          label: bi('刺探势力内幕', 'Gather Faction Intel'),
          costText: bi('1 行动牌', '1 Action Card'),
          desc: bi(
            '潜入收集当前势力情报与破绽线索。',
            'Infiltrate to gather intel and flaw clues.',
          ),
          enabled: actions.can_intel === true,
          disabledReason: bi('需 1 张行动牌', 'Requires 1 Action Card'),
          intent: { type: 'commit_faction_intel', factionId },
        },
        {
          id: 'manage_industry',
          label:
            industry.established === true
              ? bi('巡查已立产业', 'Inspect Industry')
              : bi('兴办势力产业', 'Establish Industry'),
          costText:
            industry.established === true
              ? undefined
              : `${toNum(actions.industry_cost, 50)} ${t('钱')}`,
          desc: bi(
            '朱级以上可在势力地界置办产业，按月产银钱。',
            'Establish an industry at Vermilion rank or above for monthly income.',
          ),
          enabled: actions.can_establish_industry === true,
          disabledReason: bi('需朱级声阶且备足银钱', 'Requires Vermilion rank & funds'),
          intent: { type: 'manage_industry', factionId },
        },
      ],
    },
    {
      id: 'operations',
      title: bi('角力与隐秘行动', 'Contest & Covert Ops'),
      kicker: bi(`交锋目标 · ${targetName}`, `RIVAL // ${targetName}`),
      actions: [
        {
          id: 'contest_raid',
          label: bi(`袭扰${targetName}`, `Raid ${targetName}`),
          costText: bi('1 行动牌', '1 Action Card'),
          desc: bi(
            '直接削弱敌对势力威势，提升双方警觉。',
            'Reduce rival power and raise mutual alert.',
          ),
          enabled: actions.can_raid === true && targetFactionId.length > 0,
          intent: { type: 'commit_faction_contest', factionId, targetId: targetFactionId },
        },
        {
          id: 'op_infiltrate',
          label: bi('深层渗透', 'Deep Infiltration'),
          desc: bi(
            '向目标势力布下内应以备后续翻牌/倾覆。',
            'Plant moles inside the rival faction.',
          ),
          enabled: actions.can_infiltrate === true && targetFactionId.length > 0,
          intent: { type: 'commit_faction_operation', factionId, opId: 'infiltrate' },
        },
        {
          id: 'op_tear',
          label: bi('离间撕裂', 'Sow Discord'),
          desc: bi(
            '恶化该势力与周边盟友的关系并扩大裂痕。',
            'Worsen relations and widen internal rifts.',
          ),
          enabled: actions.can_tear === true && targetFactionId.length > 0,
          danger: true,
          intent: { type: 'commit_faction_operation', factionId, opId: 'tear' },
        },
        {
          id: 'op_defect',
          label: bi('策反倒戈', 'Incite Defection'),
          desc: bi(
            '诱使高层倒戈或将暗线转为己用。',
            'Turn high-ranking figures to your side.',
          ),
          enabled: actions.can_defect === true && targetFactionId.length > 0,
          danger: true,
          intent: { type: 'commit_faction_operation', factionId, opId: 'defect' },
        },
      ],
    },
    {
      id: 'sanctum',
      title: bi('圣所契约与见证', 'Sanctum & Witness'),
      kicker: bi(
        `见证片段 · ${toNum(sanctum.witness_segments, 0)} 段`,
        `SANCTUM // ${toNum(sanctum.witness_segments, 0)} WITNESS`,
      ),
      actions: [
        {
          id: 'activate_sanctum',
          label: bi('启用数据圣所契约', 'Activate Sanctum Contract'),
          desc: bi(
            '解锁见证片段交易与挪号延限资格。',
            'Unlock witness trading and number deferral.',
          ),
          enabled:
            faction.sanctum_contract_unlocked === true && sanctum.active !== true,
          intent: { type: 'activate_sanctum', factionId },
        },
        {
          id: 'buy_witness_market',
          label: bi('市集购入见证段', 'Buy Market Witness'),
          costText: `${toNum(faction.witness_market_price, 3)} ${t('钱')}`,
          desc: bi(
            '常规购入一段见证以稳固证据或周转。',
            'Purchase a witness segment at market rate.',
          ),
          enabled:
            sanctum.active === true &&
            toNum(map.money, 0) >= toNum(faction.witness_market_price, 3),
          intent: { type: 'buy_witness', urgent: false },
        },
        {
          id: 'sell_witness',
          label: bi('变卖见证段', 'Sell Witness'),
          desc: bi(
            '将手中富余见证段换取应急银钱。',
            'Convert spare witness segments into funds.',
          ),
          enabled: sanctum.active === true && toNum(sanctum.witness_segments, 0) > 0,
          intent: { type: 'sell_witness' },
        },
        {
          id: 'defer_sanctum_number',
          label: bi('挪号延限', 'Defer Sanctum Number'),
          costText: `5 ${t('钱')}`,
          desc: bi(
            '被天听点名后花钱将期限顺延一月，避开「被听见」败局。',
            'Delay sanctum deadline by 1 month after being named.',
          ),
          enabled: sanctum.named === true,
          danger: true,
          intent: { type: 'defer_sanctum_number' },
        },
      ],
    },
    {
      id: 'training',
      title: bi('居家修习与交际', 'Home Training'),
      kicker:
        actions.is_origin_faction === true
          ? bi('本源居家修习', 'ORIGIN HOME TRAINING')
          : bi('需于本源势力修习', 'Origin Faction Only'),
      actions: [
        {
          id: 'train_physique',
          label: bi('锤炼体魄', 'Train Physique'),
          costText: bi('1 行动牌', '1 Action Card'),
          desc: bi('提升体魄属性，利于硬撼盘查与冲突检定。', 'Increase Physique.'),
          enabled: actions.can_exercise === true,
          intent: { type: 'commit_home_training', attr: 'physique' },
        },
        {
          id: 'train_intel',
          label: bi('研读卷宗', 'Study Archives'),
          costText: bi('1 行动牌', '1 Action Card'),
          desc: bi('提升智力属性，解锁更多槽位与抄录收益。', 'Increase Intelligence.'),
          enabled: actions.can_read === true,
          intent: { type: 'commit_home_training', attr: 'intelligence' },
        },
        {
          id: 'train_art',
          label: bi('吐纳悟道', 'Cultivate Arcana'),
          costText: bi('1 行动牌', '1 Action Card'),
          desc: bi('提升仙术属性，为驯龙与禁术检定蓄势。', 'Increase Arcana.'),
          enabled: actions.can_meditate === true,
          intent: { type: 'commit_home_training', attr: 'immortal_art' },
        },
        {
          id: 'train_rep',
          label: bi('走动交际', 'Socialize'),
          costText: bi(`1 行动牌 · 1 ${t('钱')}`, '1 Card · 1 Money'),
          desc: bi('广结善缘提升声望，抵御舆论与接管压力。', 'Increase Reputation.'),
          enabled: actions.can_socialize === true,
          intent: { type: 'commit_home_training', attr: 'reputation' },
        },
      ],
    },
    {
      id: 'endgame',
      title: bi('终局伏线与非攻', 'Endgame & Non-Attack'),
      kicker: bi(
        `非攻积累 · ${toNum(faction.non_attack_score, 0)} / ${toNum(
          faction.non_attack_threshold,
          90,
        )}（暗牌 ${investedDark} · 人物 ${investedPerson} · 器物 ${investedItem}：${investedDark}×10 + ${investedPerson}×5 + ${investedItem}×5）`,
        `NON-ATTACK // ${toNum(faction.non_attack_score, 0)} / ${toNum(
          faction.non_attack_threshold,
          90,
        )} (dark ${investedDark} · person ${investedPerson} · item ${investedItem})`,
      ),
      actions: [
        {
          id: 'tame_dragon',
          label: bi('驯服潜龙', 'Tame Hidden Dragon'),
          desc: bi(
            '高仙术与后期月份可触发潜龙归附，大幅推进非攻得分。',
            'Tame the dragon in late stage to boost Non-Attack progress.',
          ),
          enabled: actions.can_tame_dragon === true,
          intent: { type: 'tame_dragon', factionId },
        },
        {
          id: 'expose_truth',
          label: bi('昭示真相', 'Expose the Truth'),
          desc: bi(
            '集齐足够证据链后公诸于众，动摇南天门根基。',
            'Publish the evidence chain to shake Southern Gate.',
          ),
          enabled: actions.can_expose_truth === true,
          intent: { type: 'expose_truth', factionId },
        },
        {
          id: 'glance_beyond',
          label: bi('窥视彼岸', 'Glance Beyond'),
          desc: bi(
            '后期阶段开启高维视野推演终局走向。',
            'Peer beyond the veil in the late stage.',
          ),
          enabled: actions.can_glance === true,
          intent: { type: 'glance_beyond', factionId },
        },
        {
          id: 'counter_b_line',
          label: bi('驳斥罪状接管', 'Counter Takeover'),
          costText: bi('1 行动牌', '1 Action Card'),
          desc: bi(
            '凭证据链或声望清空 B 线罪状接管压力。',
            'Clear B-line takeover pressure using evidence or reputation.',
          ),
          enabled: actions.can_counter_takeover === true,
          danger: true,
          intent: { type: 'counter_b_line_takeover', factionId },
        },
        {
          id: 'declare_non_attack',
          label: bi('发动「非攻」', 'Declare Non-Attack'),
          desc: bi(
            '唯一正统通关入口：投出底牌与账本直指终局。',
            'Primary victory path: commit cards & ledger for final resolution.',
          ),
          enabled: faction.can_declare_non_attack === true,
          danger: true,
          intent: { type: 'declare_non_attack', factionId },
        },
      ],
    },
  ];

  return {
    factionId: meta.factionId,
    name: translateFactionName(factionId),
    blurb: t(meta.blurbKey),
    unlocked: faction.unlocked === true,
    collapsed,
    power: toNum(faction.power, 50),
    pollution: toNum(faction.pollution, 0),
    alert: toNum(faction.alert, 0),
    stance: translateStance(toStr(faction.stance, 'neutral')),
    rankName: rankLabel,
    rankTierId: toStr(faction.rank_tier_id, 'white'),
    visionText,
    canMaintainVision: faction.can_maintain === true,
    canSuppressPollution: faction.can_suppress === true,
    darkInsertUnlocked,
    canInsertDark,
    darkInsertReason,
    darkInsertsThisMonth,
    darkInsertLimit,
    pendingDarkCount,
    flaws,
    flawConclusion: toStr(faction.flaw_conclusion),
    faceUpCard,
    forecastText,
    forecastMasked: faction.forecast_masked === true,
    personnel,
    canDeclareNonAttack: faction.can_declare_non_attack === true,
    nonAttackLine: bi(
      `非攻 ${toNum(faction.non_attack_score, 0)} / ${toNum(
        faction.non_attack_threshold,
        90,
      )}（暗牌 ${investedDark} · 人物 ${investedPerson} · 器物 ${investedItem}）`,
      `NON-ATTACK ${toNum(faction.non_attack_score, 0)} / ${toNum(
        faction.non_attack_threshold,
        90,
      )} (dark ${investedDark} · person ${investedPerson} · item ${investedItem})`,
    ),
    nonAttackScore: toNum(faction.non_attack_score, 0),
    nonAttackThreshold: toNum(faction.non_attack_threshold, 90),
    subMenuSections,
    hand: cards,
  };
}
