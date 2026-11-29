// Source: Myriad_Ruin/src/core/command/month_flow_result_assembler.gd

import type { ContentDB } from "../content/content_db";
import { deepClone } from "../gdcompat";
import { CardErrorCodes } from "../rules/error_codes";
import type { FactionDeckService } from "../rules/faction/faction_deck_service";
import type { RunState } from "../state/run_state";
import { CardSnapshot } from "../view/card_snapshot";
import type { SnapshotBuilder } from "../view/snapshot_builder";
import { CommandFinalizer } from "./command_finalizer";
import { CommandResult } from "./command_result";

export class MonthFlowResultAssembler {
  state: RunState | null = null;
  content: ContentDB | null = null;
  factionDeck: FactionDeckService | null = null;
  snapshots: SnapshotBuilder | null = null;

  constructor(
    state: RunState | null,
    content: ContentDB | null,
    factionDeck: FactionDeckService | null,
    snapshots: SnapshotBuilder | null,
  ) {
    this.state = state;
    this.content = content;
    this.factionDeck = factionDeck;
    this.snapshots = snapshots;
  }

  currentSnapshot(): CardSnapshot {
    if (this.snapshots === null) {
      return new CardSnapshot();
    }
    return this.snapshots.build(this.state, this.content, this.factionDeck);
  }

  assemble(
    resultData: Record<string, unknown>,
    _commandName: string,
    eventStart: number,
  ): CommandResult {
    if (!resultData.ok) {
      const failureDetails: Record<string, unknown> = {};
      if ("stage" in resultData) {
        failureDetails.stage = String(resultData.stage ?? "");
      }
      if ("recovery_pending" in resultData) {
        failureDetails.recovery_pending = Boolean(resultData.recovery_pending);
      }
      const failure = CommandResult.failure(
        String(resultData.code ?? CardErrorCodes.WRONG_PHASE),
        failureDetails,
      );
      failure.events =
        this.state !== null ? this.state.eventLog.getEventsFrom(eventStart) : [];
      CommandFinalizer.finalize(failure, this.state, this.currentSnapshot());
      return failure;
    }
    const result = CommandResult.success(
      this.state !== null ? this.state.revision : 0,
      this.state !== null ? this.state.eventLog.getEventsFrom(eventStart) : [],
    );
    result.snapshot = this.currentSnapshot();
    result.details = deepClone(resultData);
    delete result.details.ok;
    return result;
  }
}
