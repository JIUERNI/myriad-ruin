// Source: Myriad_Ruin/src/cards/rules/placement/resolution_runner.gd

import { DEFAULT_PORT_OPTIONS, type PortBehaviorOptions } from "../../config/port_options";
import { ResolutionTiming } from "../../content/card_context_enum";
import type { CardDefinition } from "../../content/card_definition";
import type { ContentDB } from "../../content/content_db";
import type { PlacementTargetDefinition } from "../../content/placement_target_definition";
import { asDict, deepClone } from "../../gdcompat";
import type { CardInstance } from "../../state/card_instance";
import { FlowState } from "../../state/flow_state";
import type { RunState } from "../../state/run_state";
import type { ExposureService } from "../exposure_service";
import type { FactionDeckService } from "../faction/faction_deck_service";
import type { HandService } from "../hand_service";
import { CheckExecutor } from "../resolution/check_executor";
import type { EffectResolver } from "../resolution/effect_resolver";

export class ResolutionRunner {
  private _contentDb: ContentDB | null;
  private _runState: RunState | null;
  private _exposureService: ExposureService | null;
  private _handService: HandService | null;
  private _factionDeckService: FactionDeckService | null = null;
  private _checkExecutor: CheckExecutor;
  private _effectResolver: EffectResolver | null = null;
  private _portOptions: PortBehaviorOptions;

  constructor(
    contentDb: ContentDB | null,
    runState: RunState | null,
    exposureService: ExposureService | null,
    handService: HandService | null = null,
    portOptions: PortBehaviorOptions = DEFAULT_PORT_OPTIONS,
  ) {
    this._contentDb = contentDb;
    this._runState = runState;
    this._exposureService = exposureService;
    this._handService = handService;
    this._portOptions = portOptions;
    this._checkExecutor = new CheckExecutor(
      contentDb !== null ? contentDb.getRuleConfig() : null,
    );
  }

  setFactionDeckService(factionDeckService: FactionDeckService | null): void {
    this._factionDeckService = factionDeckService;
  }

  setResolutionServices(
    checkExecutor: CheckExecutor | null,
    effectResolver: EffectResolver | null,
  ): void {
    this._checkExecutor =
      checkExecutor ??
      new CheckExecutor(this._contentDb !== null ? this._contentDb.getRuleConfig() : null);
    this._effectResolver = effectResolver;
  }

  resolve(
    instance: CardInstance,
    card: CardDefinition,
    target: PlacementTargetDefinition,
    commandContext: Record<string, unknown>,
  ): Record<string, unknown> {
    if (this._runState === null || this._contentDb === null) return {};
    if (target.resolutionTiming !== ResolutionTiming.ON_COMMIT) return {};
    if (
      Object.keys(target.checkSpec).length === 0 &&
      target.effectRefs.length === 0 &&
      card.effectRefs.length === 0
    ) {
      return {};
    }

    const checkContext: Record<string, unknown> = {
      attributes: this._checkAttributes(commandContext),
      modifiers: instance.modifiers.check_modifiers ?? [],
      person_adjustments: instance.modifiers.person_adjustments ?? {},
    };
    if (this._portOptions.enableOutcastPhysiqueBonusFix) {
      checkContext.lineage_id = this._runState.lineageId;
    }

    let check: Record<string, unknown>;
    if (
      String(target.requirements.timing ?? "commit") === "resolution" &&
      "resource" in target.requirements
    ) {
      check = this._checkExecutor.resolveRequirement(target.requirements, {
        money: this._runState.money,
      });
    } else {
      check = this._checkExecutor.resolve(
        target.checkSpec,
        checkContext,
        this._runState.getRngStream("checks"),
      );
    }

    let outcome = check.passed ?? true ? "success" : "failure";
    if (!(check.valid ?? true)) {
      outcome = "failure";
    }
    const actorPersonId = String(commandContext.actor_person_id ?? "");
    if (String(check.kind ?? "none") !== "none") {
      const checkEvent: Record<string, unknown> = {
        instance_id: instance.instanceId,
        target_id: target.id,
        result: deepClone(check),
      };
      if (actorPersonId.length > 0) {
        checkEvent.actor_person_id = actorPersonId;
      }
      this._runState.recordEvent("check_resolved", checkEvent);
    }

    let factionId = String(commandContext.faction_id ?? "");
    if (this.targetRequiresFaction(target) && factionId.length === 0) {
      factionId = this._firstUnlockedFaction();
    }

    const context: Record<string, unknown> = {
      run_state: this._runState,
      content_db: this._contentDb,
      target,
      target_state: this._runState.getTargetState(target.id),
      instance,
      card,
      check_results: [deepClone(check)],
      outcome,
      rng_streams: this._runState.rngStreams,
      month: this._runState.month,
      exposure_service: this._exposureService,
      hand_service: this._handService,
      faction_id: factionId,
      faction_deck_service: this._factionDeckService,
    };

    const refs = [...target.effectRefs, ...card.effectRefs];
    let effects: Record<string, unknown>[] = [];
    if (this._effectResolver !== null) {
      effects = this._effectResolver.resolve(refs, context, outcome);
    }
    const effectTexts: string[] = [];
    for (const effectResult of effects) {
      if (!(effectResult.applied ?? false)) continue;
      const effectText = String(
        this._contentDb.getEffect(String(effectResult.effect_id ?? "")).display_text ?? "",
      );
      if (effectText.length > 0) {
        effectTexts.push(effectText);
      }
    }

    const resolutionDetails: Record<string, unknown> = {
      target_id: target.id,
      faction_id: factionId,
    };
    if (actorPersonId.length > 0) {
      resolutionDetails.actor_person_id = actorPersonId;
    }
    const resolution: Record<string, unknown> = {
      month: this._runState.month,
      outcome,
      checks: [deepClone(check)],
      effects: deepClone(effects),
      effect_texts: effectTexts,
      summary_key: `resolution.${outcome}`,
      details: resolutionDetails,
    };
    this._runState.recordEvent("placement_resolved", {
      instance_id: instance.instanceId,
      target_id: target.id,
      outcome,
      resolution: deepClone(resolution),
    });
    this._runState.resolutionHistory.push(deepClone(resolution));
    return resolution;
  }

  private _checkAttributes(commandContext: Record<string, unknown>): Record<string, number> {
    const actorPersonId = String(commandContext.actor_person_id ?? "");
    if (
      actorPersonId.length === 0 ||
      !this._runState!.persons ||
      !this._runState!.persons.isAlive(actorPersonId)
    ) {
      return this._runState!.attributes;
    }
    const personAttributes = this._runState!.persons.personAttributes(actorPersonId);
    return Object.keys(personAttributes).length > 0
      ? personAttributes
      : this._runState!.attributes;
  }

  recordRequirementFlags(target: PlacementTargetDefinition): void {
    if (this._runState === null) return;
    const monthInterval = asDict(target.requirements.month_interval);
    if (Object.keys(monthInterval).length === 0) return;
    const flagKey = String(monthInterval.flag_key ?? "");
    if (flagKey.length > 0) {
      this._runState.flow.setLastMonth(flagKey, this._runState.month);
    }
  }

  targetRequiresFaction(target: PlacementTargetDefinition): boolean {
    if (this._contentDb === null) return false;
    for (const effectId of target.effectRefs) {
      const effect = this._contentDb.getEffect(effectId);
      const params = asDict(effect.params);
      if (
        String(effect.type ?? "") === "faction_stance" &&
        Boolean(params.requires_faction ?? true)
      ) {
        return true;
      }
    }
    return false;
  }

  private _firstUnlockedFaction(): string {
    const unlocked = asDict(this._runState!.flags[FlowState.KEY_UNLOCKED_FACTIONS]);
    for (const definition of this._contentDb!.getFactionDeckDefinitions()) {
      if (unlocked[definition.factionId] ?? false) {
        return definition.factionId;
      }
    }
    const definitions = this._contentDb!.getFactionDeckDefinitions();
    return definitions.length > 0 ? definitions[0]!.factionId : "";
  }
}
