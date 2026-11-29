// Source: Myriad_Ruin/src/cards/rules/stage/stage_service.gd

import type { RuleConfig } from "../../content/rule_config";
import type { RunState } from "../../state/run_state";

export class StageService {
  static readonly Stage = {
    EARLY: 0,
    MID: 1,
    LATE: 2,
  } as const;

  static readonly EARLY = "early";
  static readonly MID = "mid";
  static readonly LATE = "late";

  static readonly EARLY_LABEL = "前期";
  static readonly MID_LABEL = "中期";
  static readonly LATE_LABEL = "后期";

  static readonly MID_POLLUTION = 30;
  static readonly LATE_POLLUTION = 60;
  static readonly MID_FALLBACK_MONTH = 15;
  static readonly LATE_FALLBACK_MONTH = 30;

  static evaluate(state: RunState | null, month = -1): string {
    if (state === null) {
      return StageService.EARLY;
    }
    const currentMonth = month < 0 ? state.month : month;
    let maxPollution = 0;
    for (const factionState of state.getFactionDecks()) {
      maxPollution = Math.max(maxPollution, factionState.pollution);
    }
    if (maxPollution >= StageService.LATE_POLLUTION || currentMonth >= StageService.LATE_FALLBACK_MONTH) {
      return StageService.LATE;
    }
    if (maxPollution >= StageService.MID_POLLUTION || currentMonth >= StageService.MID_FALLBACK_MONTH) {
      return StageService.MID;
    }
    return StageService.EARLY;
  }

  static label(stage: string): string {
    switch (stage) {
      case StageService.MID:
        return StageService.MID_LABEL;
      case StageService.LATE:
        return StageService.LATE_LABEL;
      default:
        return StageService.EARLY_LABEL;
    }
  }

  static isLate(stage: string): boolean {
    return stage === StageService.LATE;
  }

  static canDrawFromNantianmen(_stage: string, _rules: RuleConfig | null): boolean {
    return true;
  }
}
