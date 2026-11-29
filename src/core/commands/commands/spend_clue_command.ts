// Source: Myriad_Ruin/src/core/command/commands/spend_clue_command.gd

import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

/**
 * 线索三出口（2026-11-29，机制 5.7）：
 * - money：1 条线索 → 2 钱
 * - dark：3 条线索 → 1 张暗牌（进暗牌仓，仓满留在手里）
 * - open_node：1 条线索 → 黑市可见
 */
export class SpendClueCommand extends GameCommand {
  static readonly MODE_MONEY = "money";
  static readonly MODE_DARK = "dark";
  static readonly MODE_OPEN_NODE = "open_node";
  static readonly COST_MONEY = 1;
  static readonly COST_DARK = 3;
  static readonly COST_OPEN_NODE = 1;
  static readonly MONEY_GAIN = 2;

  mode = SpendClueCommand.MODE_MONEY;
  nodeId = "black_market";

  constructor() {
    super(CommandIds.SPEND_CLUE);
  }

  override configure(command: Record<string, unknown>): void {
    this.mode = String(command.mode ?? SpendClueCommand.MODE_MONEY);
    this.nodeId = String(command.node_id ?? "black_market");
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE, { phase: ctx.state.phase });
    }
    const modes = [
      SpendClueCommand.MODE_MONEY,
      SpendClueCommand.MODE_DARK,
      SpendClueCommand.MODE_OPEN_NODE,
    ];
    if (!modes.includes(this.mode)) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "unknown_mode",
        mode: this.mode,
      });
    }
    const cost =
      this.mode === SpendClueCommand.MODE_DARK
        ? SpendClueCommand.COST_DARK
        : SpendClueCommand.COST_MONEY;
    if (ctx.state.clueCount < cost) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "not_enough_clues",
        required: cost,
        clues: ctx.state.clueCount,
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    const state = ctx.state;
    if (state === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = state.eventLog.size();

    if (this.mode === SpendClueCommand.MODE_MONEY) {
      state.addClues(-SpendClueCommand.COST_MONEY);
      state.player.earnMoney(SpendClueCommand.MONEY_GAIN, "clue_exchange");
      state.advanceRevision();
      state.recordEvent("clue_spent", {
        mode: this.mode,
        clues: state.clueCount,
        money: state.money,
      });
      const result = CommandResult.success(state.revision, state.eventLog.getEventsFrom(eventStart));
      result.details = { mode: this.mode, clues: state.clueCount, money: state.money };
      return result;
    }

    if (this.mode === SpendClueCommand.MODE_DARK) {
      state.addClues(-SpendClueCommand.COST_DARK);
      // 走和抄录一样的产出：进暗牌仓
      const apply = ctx.effects !== null
        ? ctx.effects.resolveInline(
            { id: "effect.clue.dark_card", type: "dark_card", params: { to_vault: true } },
            { run_state: state, content_db: ctx.content, hand_service: ctx.hand },
          )
        : null;
      state.advanceRevision();
      state.recordEvent("clue_spent", { mode: this.mode, clues: state.clueCount });
      const result = CommandResult.success(state.revision, state.eventLog.getEventsFrom(eventStart));
      result.details = {
        mode: this.mode,
        clues: state.clueCount,
        dark: apply?.details ?? {},
      };
      return result;
    }

    state.addClues(-SpendClueCommand.COST_OPEN_NODE);
    state.vision.addNodeClue(this.nodeId, 2);
    state.advanceRevision();
    state.recordEvent("clue_spent", { mode: this.mode, node_id: this.nodeId, clues: state.clueCount });
    const result = CommandResult.success(state.revision, state.eventLog.getEventsFrom(eventStart));
    result.details = { mode: this.mode, node_id: this.nodeId, clues: state.clueCount };
    return result;
  }
}
