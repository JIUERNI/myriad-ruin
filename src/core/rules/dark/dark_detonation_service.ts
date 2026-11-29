// Source: Myriad_Ruin/src/cards/rules/dark/dark_detonation_service.gd

import { CardType } from "../../content/card_context_enum";
import type { ContentDB } from "../../content/content_db";
import { RuleConfig } from "../../content/rule_config";
import { asDict, deepClone, floori, godotStringHash, isPlainObject, toInt } from "../../gdcompat";
import { FactionDeckEntry } from "../../state/faction_deck_entry";
import type { RunState } from "../../state/run_state";
import type { StateResult } from "../../state/state_result";
import { CardErrorCodes } from "../error_codes";
import type { ExposureService } from "../exposure_service";
import { FactionDeckService } from "../faction/faction_deck_service";
import type { PlacementService } from "../placement_service";

export class DarkDetonationService {
  static readonly SHADOW_AUDIT_KIND: Record<string, string> = {
    yiti: "audit",
    jiulv: "interrogation",
    data_sanctum: "trial",
    nantianmen: "registry_check",
  };

  static readonly ECHO_TARGETS: Record<string, string[]> = {
    yiti: ["jiulv"],
    jiulv: ["yiti"],
    data_sanctum: ["nantianmen"],
    nantianmen: ["yiti", "jiulv", "data_sanctum"],
  };

  static readonly NAME_ERASE_MARK: Record<string, string> = {
    yiti: "worker_erased",
    jiulv: "disciple_expelled",
    nantianmen: "queue_shortened",
  };

  private _contentDb: ContentDB | null;
  private _runState: RunState | null;
  private _placementService: PlacementService | null;
  private _factionDeckService: FactionDeckService | null;
  private _exposureService: ExposureService | null;
  private _ruleConfig: RuleConfig;

  constructor(
    contentDb: ContentDB | null,
    runState: RunState | null,
    placementService: PlacementService | null,
    factionDeckService: FactionDeckService | null,
    exposureService: ExposureService | null,
  ) {
    this._contentDb = contentDb;
    this._runState = runState;
    this._placementService = placementService;
    this._factionDeckService = factionDeckService;
    this._exposureService = exposureService;
    this._ruleConfig =
      runState?.ruleConfig ?? contentDb?.getRuleConfig() ?? new RuleConfig();
  }

  private _applyEffectHandler(handlerId: string, factionId: string): void {
    if (this._runState === null || this._exposureService === null) return;
    switch (handlerId) {
      case "dark_shadow": {
        const auditKind = DarkDetonationService.SHADOW_AUDIT_KIND[factionId] ?? "audit";
        this._runState.flow.setFactionNextAudit(factionId, true);
        this._runState.flow.setFactionNextAuditKind(factionId, auditKind);
        this._runState.recordEvent("faction_next_audit_pending", {
          faction_id: factionId,
          audit_kind: auditKind,
          detonated_month: this._runState.month,
          due_month: this._runState.month + 1,
        });
        break;
      }
      case "dark_silence": {
        this._runState.flow.setFaceUpDisabledMonth(factionId, this._runState.month);
        if (factionId === "nantianmen") {
          this._runState.flow.setNoDrawMonth(factionId, this._runState.month);
        }
        break;
      }
      case "dark_seed": {
        this._runState.flow.setPendingDarkSeed(factionId, {
          detonated_month: this._runState.month,
        });
        break;
      }
      case "dark_echo": {
        const targets = DarkDetonationService.ECHO_TARGETS[factionId] ?? [];
        for (const targetId of targets) {
          const pendingValue = this._runState.flags.faction_relations_pending;
          const pending = Array.isArray(pendingValue) ? [...pendingValue] : [];
          const relation: Record<string, unknown> = {
            faction_a: factionId,
            faction_b: targetId,
            delta: -1,
            month: this._runState.month,
          };
          pending.push(relation);
          this._runState.flow.setFactionRelationsPending(pending);
          this._runState.recordEvent("faction_relation_change_pending", deepClone(relation));
        }
        break;
      }
      case "dark_shell": {
        if (factionId === "nantianmen") {
          this._applyShellNoSpecial(factionId);
        } else {
          this._applyShellEffect(factionId);
        }
        break;
      }
      case "dark_name": {
        const nameAmount = factionId === "data_sanctum" ? -10 : -5;
        const nameExposure = this._exposureService.apply(
          nameAmount,
          "card",
          "card.dark.name",
          "detonate",
          "dark",
        );
        this._runState.recordEvent("exposure_applied", {
          amount: nameAmount,
          total: nameExposure.total,
          month_delta: nameExposure.monthDelta,
          source_id: "card.dark.name",
          faction_id: factionId,
          timing: "detonate",
        });
        if (factionId in DarkDetonationService.NAME_ERASE_MARK) {
          const eraseMark = DarkDetonationService.NAME_ERASE_MARK[factionId] ?? "";
          this._runState.flow.setDarkNameErased(factionId, eraseMark);
          this._runState.recordEvent("dark_name_erased", {
            faction_id: factionId,
            mark: eraseMark,
            month: this._runState.month,
          });
        }
        break;
      }
    }
  }

  private _applyShellNoSpecial(factionId: string): void {
    if (this._factionDeckService === null || this._runState === null) return;
    const fallback = this._factionDeckService.applyPollution(factionId, 15, true, true);
    if (Boolean(fallback.ok) && Boolean(fallback.changed)) {
      this._runState.recordEvent("dark_shell_no_special_pollution", {
        faction_id: factionId,
        amount: 15,
        total_with_base_at_mid_band: 40,
      });
    }
  }

  resolvePendingDetonations(advanceRevision = true): Record<string, unknown> {
    if (
      this._runState === null ||
      this._contentDb === null ||
      this._factionDeckService === null ||
      this._exposureService === null
    ) {
      return { ok: false, code: CardErrorCodes.RUN_NOT_STARTED, processed: 0 };
    }
    const eventStart = this._runState.eventLog.size();
    let processed = 0;
    for (const rawEvent of deepClone(this._runState.pendingDarkDetonations)) {
      if (!isPlainObject(rawEvent) || Boolean(rawEvent.consumed)) {
        continue;
      }
      const step = this._resolveOneDetonation(rawEvent);
      if (!step.ok) {
        if (processed > 0 && advanceRevision) {
          this._runState.advanceRevision();
        }
        return {
          ok: false,
          code: String(step.code ?? CardErrorCodes.FACTION_POLLUTION_INVALID),
          processed,
          blocked: true,
          events: this._runState.eventLog.getEventsFrom(eventStart),
          revision: this._runState.revision,
        };
      }
      processed += 1;
    }
    if (processed > 0 && advanceRevision) {
      this._runState.advanceRevision();
    }
    return {
      ok: true,
      processed,
      events: this._runState.eventLog.getEventsFrom(eventStart),
      revision: this._runState.revision,
    };
  }

  private _resolveOneDetonation(eventData: Record<string, unknown>): Record<string, unknown> {
    if (
      this._runState === null ||
      this._contentDb === null ||
      this._factionDeckService === null
    ) {
      return { ok: false, code: CardErrorCodes.FACTION_DARK_LIFECYCLE_INVALID };
    }
    const eventId = String(eventData.event_id ?? "");
    const factionId = String(eventData.faction_id ?? "");
    const card = this._contentDb.getCard(String(eventData.card_id ?? ""));
    if (eventId.length === 0 || card === null || card.type !== CardType.DARK) {
      return { ok: false, code: CardErrorCodes.FACTION_DARK_LIFECYCLE_INVALID };
    }
    const handlerId = String(card.typeProfile.handler_id ?? "");
    const handlerCheck = this._validateEffectHandler(handlerId);
    if (!handlerCheck.ok) {
      return handlerCheck;
    }
    let band = String(eventData.inserted_band ?? "");
    if (band.length === 0) {
      band = FactionDeckService.positionBand(toInt(eventData.inserted_position, 0), 10);
    }
    const pollutionBase = toInt(card.typeProfile.pollution_on_detonate, 0);
    const multiplier = this._pollutionMultiplier(band);
    const pollutionAmount = floori(pollutionBase * multiplier);
    const pollutionResult = this._factionDeckService.applyPollution(
      factionId,
      pollutionAmount,
      true,
      true,
    );
    if (!pollutionResult.ok) {
      return pollutionResult;
    }
    const pollutionApplied = pollutionResult.changed ? pollutionAmount : 0;

    const detonationDeck = this._runState.getFactionDeck(factionId);
    if (detonationDeck !== null) {
      const detonationPower = detonationDeck.condition.applyPower(
        -this._ruleConfig.factionPowerDarkDetonatePenalty,
        "dark_detonate",
        this._runState.month,
      );
      this._appendStateEvents(detonationPower, factionId);
    }
    this._applyEffectHandler(handlerId, factionId);

    const discovered = false;
    const cardReveal: Record<string, unknown> = {
      card_id: card.id,
      display_name: String(card.metadata.display_name ?? card.id),
      display_text: String(card.metadata.display_text ?? ""),
      title_key: card.titleKey,
      text_key: card.textKey,
      art_key: card.artKey,
      effect_text: String(card.typeProfile.effect_text ?? card.metadata.effect ?? ""),
    };
    this._runState.recordEvent("dark_card_detonated", {
      faction_id: factionId,
      month: this._runState.month,
      band,
      pollution_base: pollutionBase,
      pollution_multiplier: multiplier,
      pollution_applied: pollutionApplied,
      discovered: false,
      stance: "",
      card_revealed: cardReveal,
      effect_handler_id: handlerId,
    });

    const evidenceKey = `dark_detonation:${factionId}:${card.id}:${godotStringHash(eventId)}`;
    this._runState.collectEvidence(evidenceKey, "dark_detonation", {
      faction_id: factionId,
      card_id: card.id,
      month: this._runState.month,
    });

    const consumed = this._factionDeckService.consumeDarkDetonation(eventId);
    if (!consumed.ok || !consumed.changed) {
      return { ok: false, code: CardErrorCodes.FACTION_DARK_LIFECYCLE_INVALID };
    }
    return { ok: true, discovered, pollution: pollutionApplied };
  }

  private _validateEffectHandler(handlerId: string): Record<string, unknown> {
    switch (handlerId) {
      case "":
      case "default":
      case "dark_shadow":
      case "dark_silence":
      case "dark_seed":
      case "dark_echo":
      case "dark_shell":
      case "dark_name":
        return { ok: true };
      default:
        return { ok: false, code: "DARK_EFFECT_HANDLER_UNKNOWN" };
    }
  }

  private _applyShellEffect(factionId: string): void {
    if (this._runState === null || this._factionDeckService === null) return;
    const state = this._runState.getFactionDeck(factionId);
    if (state === null) return;
    const candidates: FactionDeckEntry[] = [];
    for (const entry of state.queue) {
      if (
        entry !== null &&
        entry.source === FactionDeckEntry.SOURCE_FACTION &&
        entry.deckRole === "special" &&
        entry.state !== FactionDeckEntry.STATE_DESTROYED &&
        !state.permanentlyRemovedSpecialEntryIds.includes(entry.entryId)
      ) {
        candidates.push(entry);
      }
    }
    if (candidates.length === 0) {
      const fallback = this._factionDeckService.applyPollution(factionId, 15, true, true);
      if (Boolean(fallback.ok) && Boolean(fallback.changed)) {
        this._runState.recordEvent("dark_shell_no_special_pollution", {
          faction_id: factionId,
          amount: 15,
          total_with_base_at_mid_band: 40,
        });
      }
      return;
    }
    const rng = this._runState.getRngStream("checks");
    if (rng === null) return;
    const selected = candidates[rng.randiRange(0, candidates.length - 1)];
    if (!selected) return;
    const removal = this._factionDeckService.registerPermanentlyRemovedSpecial(
      factionId,
      selected.entryId,
    );
    if (Boolean(removal.ok) && Boolean(removal.changed)) {
      state.eraseQueueEntry(selected);
      this._runState.recordEvent("dark_shell_special_removed", {
        faction_id: factionId,
        entry_id: selected.entryId,
      });
    }
  }

  private _pollutionMultiplier(band: string): number {
    switch (band) {
      case "top":
        return this._ruleConfig.darkPollutionMultiplierTop;
      case "mid":
        return this._ruleConfig.darkPollutionMultiplierMiddle;
      case "bottom":
        return this._ruleConfig.darkPollutionMultiplierBottom;
      default:
        return this._ruleConfig.darkPollutionMultiplierMiddle;
    }
  }

  private _appendStateEvents(result: StateResult, factionId: string): void {
    if (this._runState === null) return;
    for (const event of result.events) {
      const payload = deepClone(asDict(event.payload));
      payload.faction_id = factionId;
      this._runState.recordEvent(String(event.kind || "state_event"), payload);
    }
  }
}
