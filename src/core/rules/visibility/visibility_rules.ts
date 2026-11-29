// Source: Myriad_Ruin/src/cards/rules/visibility/visibility_rules.gd

import { FlowState } from "../../state/flow_state";
import type { RunState } from "../../state/run_state";

export class VisibilityRules {
  static isFactionPublicState(state: RunState | null, factionId: string): boolean {
    if (state === null) return false;
    const factionState = state.getFactionDeck(factionId);
    if (factionState === null || !factionState.initialized || factionState.collapsed) {
      return false;
    }
    if (state.vision && state.vision.isVisible(factionId, state.month)) {
      return true;
    }
    const unlockedRaw = state.getFlag(FlowState.KEY_UNLOCKED_FACTIONS, {});
    if (typeof unlockedRaw !== "object" || unlockedRaw === null || Array.isArray(unlockedRaw)) {
      return false;
    }
    const unlocked = unlockedRaw as Record<string, unknown>;
    return Boolean(unlocked[factionId] ?? false);
  }
}
