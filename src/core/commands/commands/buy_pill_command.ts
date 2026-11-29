// Source: Myriad_Ruin/src/core/command/commands/buy_pill_command.gd

import { CardInstance } from "../../state/card_instance";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CardErrorCodes } from "../../rules/error_codes";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

/** 买丹药（2026-11-29）：书斋买一颗 5 钱；一回合最多一颗；最多持有 3 颗。 */
export class BuyPillCommand extends GameCommand {
  static readonly PRICE = 5;
  static readonly HOLD_LIMIT = 3;
  static readonly PILLS: readonly string[] = [
    "card.item.pill.calm",
    "card.item.pill.marrow_body",
    "card.item.pill.marrow_mind",
    "card.item.pill.marrow_art",
  ];

  pillId = "card.item.pill.calm";

  constructor() {
    super(CommandIds.BUY_PILL);
  }

  override configure(command: Record<string, unknown>): void {
    this.pillId = String(command.pill_id ?? "card.item.pill.calm");
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE, { phase: ctx.state.phase });
    }
    if (!BuyPillCommand.PILLS.includes(this.pillId)) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, { reason: "unknown_pill" });
    }
    if (ctx.state.money < BuyPillCommand.PRICE) {
      return ValidationResult.failure(CardErrorCodes.NOT_ENOUGH_MONEY, {
        required: BuyPillCommand.PRICE,
        available: ctx.state.money,
      });
    }
    if (Number(ctx.state.flags["last_month:buy_pill"] ?? -1) === ctx.state.month) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "one_pill_per_month",
      });
    }
    let held = 0;
    for (const id of ctx.state.hand) {
      const instance = ctx.state.getInstance(id);
      if (instance !== null && instance.definitionId.startsWith("card.item.pill")) held += 1;
    }
    if (held >= BuyPillCommand.HOLD_LIMIT) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "pill_hold_limit",
        held,
        limit: BuyPillCommand.HOLD_LIMIT,
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    const state = ctx.state!;
    const eventStart = state.eventLog.size();
    state.player.forceMoney(Math.max(0, state.money - BuyPillCommand.PRICE));
    const instanceId = state.allocateInstanceId();
    const instance = CardInstance.create(instanceId, this.pillId, RunState.OWNER_PLAYER, state.month, "buy_pill");
    instance.zone = CardInstance.ZONE_HAND;
    instance.state = CardInstance.STATE_IDLE;
    state.addInstance(instance);
    state.addToHand(instanceId);
    state.flags["last_month:buy_pill"] = state.month;
    state.advanceRevision();
    const details: Record<string, unknown> = {
      pill_id: this.pillId,
      instance_id: instanceId,
      money_spent: BuyPillCommand.PRICE,
      month: state.month,
    };
    state.recordEvent("pill_bought", { ...details });
    const result = CommandResult.success(state.revision, state.eventLog.getEventsFrom(eventStart));
    result.details = details;
    return result;
  }
}
