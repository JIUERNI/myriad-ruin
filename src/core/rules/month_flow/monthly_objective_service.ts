// Source: Myriad_Ruin/src/cards/rules/month_flow/monthly_objective_service.gd

import { maxi } from "../../gdcompat";
import { RankState } from "../../state/rank_state";
import type { RunState } from "../../state/run_state";
import { VisionState } from "../../state/vision_state";

export class MonthlyObjectiveService {
  static readonly STAGE_GATHER_FLAWS = 1;
  static readonly STAGE_COLLAPSE_TARGET = 2;
  static readonly STAGE_ENDGAME = 3;

  static readonly FACTION_ORDER: readonly string[] = [
    "yiti",
    "jiulv",
    "data_sanctum",
    "nantianmen",
  ];
  static readonly FACTION_NAMES: Record<string, string> = {
    yiti: "义体坊",
    jiulv: "旧律山门",
    data_sanctum: "数据圣所",
    nantianmen: "南天门",
  };
  static readonly DEFAULT_EVIDENCE_REQUIRED = 6;

  static evaluate(state: RunState | null): Record<string, unknown> {
    if (state === null) {
      return MonthlyObjectiveService._objective(
        "idle",
        MonthlyObjectiveService.STAGE_GATHER_FLAWS,
        "查看本月目标",
        "开始一局后，这里会给出本月该做的事。",
        "",
        false,
      );
    }
    const evidenceCount = MonthlyObjectiveService._evidenceCount(state);
    const evidenceRequired = MonthlyObjectiveService._evidenceRequired(state);
    const collapsedFaction = MonthlyObjectiveService._firstCollapsedFaction(state);
    const tierReached = MonthlyObjectiveService._maxRankTier(state) >= RankState.TIER_BLACK;
    const evidenceReady = evidenceCount >= evidenceRequired;
    if (collapsedFaction.length > 0 || tierReached || evidenceReady) {
      const completed = state.isRunEnded() || state.flow.retireRequested();
      const objective = MonthlyObjectiveService._objective(
        "endgame_push",
        MonthlyObjectiveService.STAGE_ENDGAME,
        "发动非攻或申请退休",
        "阶梯、证据与崩解都已到位。把最后一步做完：发动非攻，或带着证据链申请退休。",
        "nantianmen",
        completed,
      );
      objective.evidence_count = evidenceCount;
      objective.evidence_required = evidenceRequired;
      objective.collapsed_faction_id = collapsedFaction;
      return objective;
    }
    const targetFaction = MonthlyObjectiveService._firstFlawCompleteFaction(state);
    if (targetFaction.length > 0) {
      const targetName = MonthlyObjectiveService._factionName(targetFaction);
      const collapseObjective = MonthlyObjectiveService._objective(
        "collapse_target",
        MonthlyObjectiveService.STAGE_COLLAPSE_TARGET,
        `向${targetName}塞入暗牌`,
        `你已看穿${targetName}。把暗牌塞进它的牌堆，把污染推过崩解线。`,
        targetFaction,
        false,
      );
      collapseObjective.i18n_title_key = '向 {faction} 塞入暗牌';
      collapseObjective.i18n_desc_key =
        '你已看穿 {faction}。把暗牌塞进它的牌堆，把污染推过崩解线。';
      collapseObjective.i18n_params = { faction: targetName };
      collapseObjective.flaw_count = state.vision.flawCount(targetFaction);
      collapseObjective.flaw_total = VisionState.FLAW_TOTAL;
      return collapseObjective;
    }
    const leadFaction = MonthlyObjectiveService._leadFlawFaction(state);
    const leadName =
      leadFaction.length > 0 ? MonthlyObjectiveService._factionName(leadFaction) : "";
    let description = "去酒馆听书、青楼打听，先凑齐任一势力的 3 条破绽。";
    if (leadName.length > 0) {
      description = `已经摸到${leadName}的边。继续打听，凑齐它的 3 条破绽。`;
    }
    const gatherObjective = MonthlyObjectiveService._objective(
      "gather_flaws",
      MonthlyObjectiveService.STAGE_GATHER_FLAWS,
      "打听破绽情报",
      description,
      leadFaction,
      false,
    );
    gatherObjective.i18n_title_key = '打听破绽情报';
    gatherObjective.i18n_desc_key =
      leadName.length > 0
        ? '已经摸到 {faction} 的边。继续打听，凑齐它的 {n} 条破绽。'
        : '去酒馆听书、青楼打听，先凑齐任一势力的 {n} 条破绽。';
    gatherObjective.i18n_params = { faction: leadName, n: VisionState.FLAW_TOTAL };
    gatherObjective.flaw_count =
      leadFaction.length > 0 ? state.vision.flawCount(leadFaction) : 0;
    gatherObjective.flaw_total = VisionState.FLAW_TOTAL;
    return gatherObjective;
  }

  private static _objective(
    id: string,
    stage: number,
    title: string,
    description: string,
    targetFactionId: string,
    completed: boolean,
  ): Record<string, unknown> {
    return {
      id,
      stage,
      title,
      description,
      target_faction_id: targetFactionId,
      completed,
    };
  }

  private static _factionName(factionId: string): string {
    return MonthlyObjectiveService.FACTION_NAMES[factionId] ?? factionId;
  }

  private static _firstFlawCompleteFaction(state: RunState): string {
    for (const factionId of MonthlyObjectiveService.FACTION_ORDER) {
      if (!state.vision.hasAllFlaws(factionId)) {
        continue;
      }
      const deck = state.getFactionDeck(factionId);
      if (deck !== null && deck.collapsed) {
        continue;
      }
      return factionId;
    }
    return "";
  }

  private static _leadFlawFaction(state: RunState): string {
    let lead = "";
    let leadCount = 0;
    for (const factionId of MonthlyObjectiveService.FACTION_ORDER) {
      const count = state.vision.flawCount(factionId);
      if (count > leadCount) {
        lead = factionId;
        leadCount = count;
      }
    }
    return lead;
  }

  private static _firstCollapsedFaction(state: RunState): string {
    for (const factionId of MonthlyObjectiveService.FACTION_ORDER) {
      const deck = state.getFactionDeck(factionId);
      if (deck !== null && deck.collapsed) {
        return factionId;
      }
    }
    return "";
  }

  private static _maxRankTier(state: RunState): number {
    let result = 0;
    for (const factionId of MonthlyObjectiveService.FACTION_ORDER) {
      result = maxi(result, state.ranks.tier(factionId));
    }
    return result;
  }

  private static _evidenceCount(state: RunState): number {
    return state.endgame.evidenceIds().length;
  }

  private static _evidenceRequired(state: RunState): number {
    if (state.ruleConfig === null) {
      return MonthlyObjectiveService.DEFAULT_EVIDENCE_REQUIRED;
    }
    return state.ruleConfig.retirementEvidenceRequired;
  }
}
