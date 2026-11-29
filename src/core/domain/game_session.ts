// Source: Myriad_Ruin/src/domain/game_session.gd

import { RunContextFactory } from "../app/run_context_factory";
import { CardSystem } from "../card_system";
import { CommandFactory } from "../commands/command_factory";
import { CommandIds } from "../commands/command_ids";
import { CommandPipeline } from "../commands/command_pipeline";
import { CommandRegistry } from "../commands/command_registry";
import { CommandResult } from "../commands/command_result";
import { CreateNewRunCommand } from "../commands/commands/create_new_run_command";
import type { GameCommand } from "../commands/game_command";
import { DEFAULT_PORT_OPTIONS, type PortBehaviorOptions } from "../config/port_options";
import { CardErrorCodes } from "../rules/error_codes";
import type { RunState } from "../state/run_state";
import { CardSnapshot } from "../view/card_snapshot";
import type { PlayerView } from "../view/player/player_view";
import { ViewRequest } from "../view/player/view_request";
import { type PublishActions, PublishPolicy } from "./publish_policy";
import { ViewBuilder } from "./view_builder";

export type PublishListener = (actions: PublishActions) => void;

export class GameSession {
  private _cardSystem: CardSystem | null = null;
  private _viewBuilder: ViewBuilder = new ViewBuilder();
  private _commandRegistry: CommandRegistry = new CommandRegistry();
  private _commandInProgress = false;
  private _portOptions: PortBehaviorOptions;
  private _onPublish: PublishListener | null;
  private _lastPublishActions: PublishActions | null = null;

  constructor(
    portOptions: PortBehaviorOptions = DEFAULT_PORT_OPTIONS,
    onPublish: PublishListener | null = null,
  ) {
    this._portOptions = portOptions;
    this._onPublish = onPublish;
  }

  getPortOptions(): PortBehaviorOptions {
    return this._portOptions;
  }

  getCardSystem(): CardSystem | null {
    return this._cardSystem;
  }

  getRunState(): RunState | null {
    return this._cardSystem !== null ? this._cardSystem.getRunState() : null;
  }

  exportSavePayload(): {
    lineage_id: string;
    faction_id: string;
    month: number;
    phase: string;
    root_seed: string;
    run_state: Record<string, unknown>;
  } | null {
    const state = this.getRunState();
    if (state === null) {
      return null;
    }
    return {
      lineage_id: state.lineageId,
      faction_id: state.vision.originFaction(),
      month: state.month,
      phase: state.phase,
      root_seed: String(state.rootSeed),
      run_state: state.toDictionary(),
    };
  }

  restoreFromRunState(runStateData: Record<string, unknown>): CommandResult {
    if (this._commandInProgress) {
      return this._failure(CardErrorCodes.COMMAND_IN_PROGRESS, { command: "restore_run" });
    }
    this._commandInProgress = true;
    const candidate = new CardSystem(this._portOptions);
    const result = candidate.restoreRunState(runStateData);
    if (result.ok) {
      this._cardSystem = candidate;
      this._viewBuilder.rebind(this._cardSystem);
    }
    this._commandInProgress = false;
    return result;
  }

  getLastPublishActions(): PublishActions | null {
    return this._lastPublishActions;
  }

  startNewRun(
    lineageId: string,
    rootSeed: number = CardSystem.DEFAULT_ROOT_SEED,
    factionId = "",
  ): CommandResult {
    if (this._commandInProgress) {
      return this._failure(CardErrorCodes.COMMAND_IN_PROGRESS, { lineage_id: lineageId });
    }
    this._commandInProgress = true;
    const previousPhase = this._currentPhase();
    const result = this._runCommand(new CreateNewRunCommand(lineageId, rootSeed, factionId));
    this._publishCompleted(result, previousPhase);
    this._commandInProgress = false;
    return result;
  }

  submit(command: Record<string, unknown>): CommandResult {
    const commandName = String(command.type ?? command.command ?? "");
    if (this._commandInProgress) {
      return this._failure(CardErrorCodes.COMMAND_IN_PROGRESS, { command: commandName });
    }
    this._commandInProgress = true;
    const previousPhase = this._currentPhase();
    const cmd = CommandFactory.create(command, this._commandRegistry);
    let result: CommandResult;
    if (cmd === null) {
      result = this._failure(CardErrorCodes.UNKNOWN_COMMAND, { command: commandName });
    } else if (this._cardSystem === null && cmd.id !== CommandIds.CREATE_NEW_RUN) {
      result = this._failure(CardErrorCodes.RUN_NOT_STARTED);
    } else {
      result = this._runCommand(cmd);
    }
    this._publishCompleted(result, previousPhase);
    this._commandInProgress = false;
    return result;
  }

  query(request: ViewRequest): PlayerView {
    return this._viewBuilder.build(request);
  }

  view(
    requestOrKind: ViewRequest | string,
    opts?: { factionId?: string; locationId?: string; month?: number },
  ): PlayerView {
    if (typeof requestOrKind === "string") {
      return this.query(
        new ViewRequest(
          requestOrKind,
          opts?.factionId ?? "",
          opts?.locationId ?? "",
          opts?.month ?? 0,
        ),
      );
    }
    return this.query(requestOrKind);
  }

  private _runCommand(cmd: GameCommand): CommandResult {
    const ctx = RunContextFactory.make(this._cardSystem);
    ctx.portOptions = this._portOptions;
    const result = CommandPipeline.run(cmd, ctx);
    if (
      result.ok &&
      cmd.id === CommandIds.CREATE_NEW_RUN &&
      ctx.pendingCandidate !== null
    ) {
      this._cardSystem = ctx.pendingCandidate;
      this._viewBuilder.rebind(this._cardSystem);
    }
    return result;
  }

  private _publishCompleted(result: CommandResult | null, previousPhase: string): void {
    if (result === null) {
      return;
    }
    const state = this._cardSystem !== null ? this._cardSystem.getRunState() : null;
    const actions = PublishPolicy.collect(result, previousPhase, state, this._currentPhase());
    this._lastPublishActions = actions;
    if (this._onPublish !== null) {
      this._onPublish(actions);
    }
  }

  private _failure(code: string, details: Record<string, unknown> = {}): CommandResult {
    const result = CommandResult.failure(code, details);
    result.snapshot =
      this._cardSystem !== null ? this._cardSystem.getSnapshot().deepViewCopy() : new CardSnapshot();
    result.revision = result.snapshot.revision;
    return result;
  }

  private _currentPhase(): string {
    if (this._cardSystem === null) {
      return "";
    }
    const state = this._cardSystem.getRunState();
    return state !== null ? state.phase : "";
  }
}
