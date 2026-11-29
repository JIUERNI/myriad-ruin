// Source: Myriad_Ruin/src/core/command/command_registry.gd

import { CommandIds } from "./command_ids";
import { ActivateSanctumCommand } from "./commands/activate_sanctum_command";
import { AddHandCardCommand } from "./commands/add_hand_card_command";
import { AdvancePersonQuestCommand } from "./commands/advance_person_quest_command";
import { ApplyFactionPollutionCommand } from "./commands/apply_faction_pollution_command";
import { AssignPersonToFactionCommand } from "./commands/assign_person_to_faction_command";
import { BeginFirstMonthCommand } from "./commands/begin_first_month_command";
import { BeginMonthCommand } from "./commands/begin_month_command";
import { BeginNextMonthCommand } from "./commands/begin_next_month_command";
import { BuyWitnessCommand } from "./commands/buy_witness_command";
import { CommitCardCommand } from "./commands/commit_card_command";
import { CommitFactionContestCommand } from "./commands/commit_faction_contest_command";
import { CommitFactionIntelCommand } from "./commands/commit_faction_intel_command";
import { CommitFactionOperationCommand } from "./commands/commit_faction_operation_command";
import { CommitHomeTrainingCommand } from "./commands/commit_home_training_command";
import { CommitLocationActionCommand } from "./commands/commit_location_action_command";
import { CommitMeditationCommand } from "./commands/commit_meditation_command";
import { CompleteRankBranchCommand } from "./commands/complete_rank_branch_command";
import { CounterBLineTakeoverCommand } from "./commands/counter_b_line_takeover_command";
import { CreateNewRunCommand } from "./commands/create_new_run_command";
import { DeclareNonAttackCommand } from "./commands/declare_non_attack_command";
import { SectTournamentCommand } from "./commands/sect_tournament_command";
import { SubstitutePersonCommand } from "./commands/substitute_person_command";
import { TrainPersonCommand } from "./commands/train_person_command";
import { SpendClueCommand } from "./commands/spend_clue_command";
import { BuyPillCommand } from "./commands/buy_pill_command";
import { CastSpellCommand } from "./commands/cast_spell_command";
import { DeferSanctumNumberCommand } from "./commands/defer_sanctum_number_command";
import { DiscardHandCardCommand } from "./commands/discard_hand_card_command";
import { DrawFactionCardCommand } from "./commands/draw_faction_card_command";
import { DrawFactionMonthBatchCommand } from "./commands/draw_faction_month_batch_command";
import { EndMonthCommand } from "./commands/end_month_command";
import { ExposeTruthCommand } from "./commands/expose_truth_command";
import { GlanceBeyondCommand } from "./commands/glance_beyond_command";
import { InsertContactIntoFactionCommand } from "./commands/insert_contact_into_faction_command";
import { InsertDarkCommand } from "./commands/insert_dark_command";
import { InsertDarkIntoFactionDeckCommand } from "./commands/insert_dark_into_faction_deck_command";
import { InsertIntoFactionDeckCommand } from "./commands/insert_into_faction_deck_command";
import { LockFaceUpInterventionCommand } from "./commands/lock_face_up_intervention_command";
import { MaintainFactionVisionCommand } from "./commands/maintain_faction_vision_command";
import { ManageIndustryCommand } from "./commands/manage_industry_command";
import { MoveHandCardCommand } from "./commands/move_hand_card_command";
import { PayInterestCommand } from "./commands/pay_interest_command";
import { PromoteRankCommand } from "./commands/promote_rank_command";
import { RelocateCardCommand } from "./commands/relocate_card_command";
import { RemoveHandCardCommand } from "./commands/remove_hand_card_command";
import { ResolvePendingDarkDetonationsCommand } from "./commands/resolve_pending_dark_detonations_command";
import { RespondMonthEventCommand } from "./commands/respond_month_event_command";
import { RetireCommand } from "./commands/retire_command";
import { ReturnToHandCommand } from "./commands/return_to_hand_command";
import { SellWitnessCommand } from "./commands/sell_witness_command";
import { SortHandCommand } from "./commands/sort_hand_command";
import { SuppressPollutionCommand } from "./commands/suppress_pollution_command";
import { TameDragonCommand } from "./commands/tame_dragon_command";
import { UseItemCommand } from "./commands/use_item_command";
import { WhitewashExposureCommand } from "./commands/whitewash_exposure_command";
import type { GameCommand } from "./game_command";

export type CommandConstructor = new () => GameCommand;

export class CommandRegistry {
  private _constructors: Map<string, CommandConstructor> = new Map();

  constructor() {
    this.register(CommandIds.CREATE_NEW_RUN, CreateNewRunCommand);
    this.register(CommandIds.BEGIN_NEXT_MONTH, BeginNextMonthCommand);
    this.register(CommandIds.END_MONTH, EndMonthCommand);
    this.register(CommandIds.BEGIN_FIRST_MONTH, BeginFirstMonthCommand);
    this.register(CommandIds.BEGIN_MONTH, BeginMonthCommand);
    this.register(CommandIds.LOCK_FACE_UP_INTERVENTION, LockFaceUpInterventionCommand);
    this.register(CommandIds.MAINTAIN_FACTION_VISION, MaintainFactionVisionCommand);
    this.register(CommandIds.RESPOND_MONTH_EVENT, RespondMonthEventCommand);
    this.register(CommandIds.COMMIT_LOCATION_ACTION, CommitLocationActionCommand);
    this.register(CommandIds.INSERT_DARK, InsertDarkCommand);
    this.register(CommandIds.ADD_HAND_CARD, AddHandCardCommand);
    this.register(CommandIds.REMOVE_HAND_CARD, RemoveHandCardCommand);
    this.register(CommandIds.DISCARD_HAND_CARD, DiscardHandCardCommand);
    this.register(CommandIds.SORT_HAND, SortHandCommand);
    this.register(CommandIds.MOVE_HAND_CARD, MoveHandCardCommand);
    this.register(CommandIds.COMMIT_CARD, CommitCardCommand);
    this.register(CommandIds.INSERT_INTO_FACTION_DECK, InsertIntoFactionDeckCommand);
    this.register(CommandIds.INSERT_DARK_INTO_FACTION_DECK, InsertDarkIntoFactionDeckCommand);
    this.register(
      CommandIds.RESOLVE_PENDING_DARK_DETONATIONS,
      ResolvePendingDarkDetonationsCommand,
    );
    this.register(CommandIds.RETURN_TO_HAND, ReturnToHandCommand);
    this.register(CommandIds.RELOCATE_CARD, RelocateCardCommand);
    this.register(CommandIds.DRAW_FACTION_CARD, DrawFactionCardCommand);
    this.register(CommandIds.DRAW_FACTION_MONTH_BATCH, DrawFactionMonthBatchCommand);
    this.register(CommandIds.APPLY_FACTION_POLLUTION, ApplyFactionPollutionCommand);
    this.register(CommandIds.COMMIT_MEDITATION, CommitMeditationCommand);
    this.register(CommandIds.WHITEWASH_EXPOSURE, WhitewashExposureCommand);
    this.register(CommandIds.PAY_INTEREST, PayInterestCommand);
    this.register(CommandIds.DEFER_SANCTUM_NUMBER, DeferSanctumNumberCommand);
    this.register(CommandIds.ACTIVATE_SANCTUM, ActivateSanctumCommand);
    this.register(CommandIds.BUY_WITNESS, BuyWitnessCommand);
    this.register(CommandIds.SELL_WITNESS, SellWitnessCommand);
    this.register(CommandIds.PROMOTE_RANK, PromoteRankCommand);
    this.register(CommandIds.ASSIGN_PERSON_TO_FACTION, AssignPersonToFactionCommand);
    this.register(CommandIds.COMPLETE_RANK_BRANCH, CompleteRankBranchCommand);
    this.register(CommandIds.COMMIT_HOME_TRAINING, CommitHomeTrainingCommand);
    this.register(CommandIds.USE_ITEM, UseItemCommand);
    this.register(CommandIds.ADVANCE_PERSON_QUEST, AdvancePersonQuestCommand);
    this.register(CommandIds.COMMIT_FACTION_INTEL, CommitFactionIntelCommand);
    this.register(CommandIds.COMMIT_FACTION_CONTEST, CommitFactionContestCommand);
    this.register(CommandIds.COMMIT_FACTION_OPERATION, CommitFactionOperationCommand);
    this.register(CommandIds.MANAGE_INDUSTRY, ManageIndustryCommand);
    this.register(CommandIds.TAME_DRAGON, TameDragonCommand);
    this.register(CommandIds.GLANCE_BEYOND, GlanceBeyondCommand);
    this.register(CommandIds.EXPOSE_TRUTH, ExposeTruthCommand);
    this.register(CommandIds.COUNTER_B_LINE_TAKEOVER, CounterBLineTakeoverCommand);
    this.register(CommandIds.SUPPRESS_POLLUTION, SuppressPollutionCommand);
    this.register(CommandIds.INSERT_CONTACT_INTO_FACTION, InsertContactIntoFactionCommand);
    this.register(CommandIds.DECLARE_NON_ATTACK, DeclareNonAttackCommand);
    this.register(CommandIds.SECT_TOURNAMENT, SectTournamentCommand);
    this.register(CommandIds.SUBSTITUTE_PERSON, SubstitutePersonCommand);
    this.register(CommandIds.TRAIN_PERSON, TrainPersonCommand);
    this.register(CommandIds.SPEND_CLUE, SpendClueCommand);
    this.register(CommandIds.BUY_PILL, BuyPillCommand);
    this.register(CommandIds.CAST_SPELL, CastSpellCommand);
    this.register(CommandIds.RETIRE, RetireCommand);
  }

  register(commandId: string, commandCtor: CommandConstructor | null): boolean {
    if (commandId.length === 0 || commandCtor === null) {
      return false;
    }
    this._constructors.set(commandId, commandCtor);
    return true;
  }

  constructorFor(commandId: string): CommandConstructor | null {
    return this._constructors.get(commandId) ?? null;
  }

  has(commandId: string): boolean {
    return this._constructors.has(commandId);
  }

  registeredIds(): string[] {
    return [...this._constructors.keys()].sort();
  }

  clear(): void {
    this._constructors.clear();
  }
}
