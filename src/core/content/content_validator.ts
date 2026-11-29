// Source: Myriad_Ruin/src/cards/content/content_validator.gd

import { isPlainObject } from "../gdcompat";
import type { ContentDocument } from "./content_document";
import { ContentIssue } from "./content_issue";
import { ContentRegistries } from "./content_registries";
import type { ContentValidationReport } from "./content_validation_report";
import { CardTargetValidator } from "./validators/card_target_validator";
import { ContentValidationContext } from "./validators/content_validation_context";
import { EventNarrativeValidator } from "./validators/event_narrative_validator";
import { FactionDeckValidator } from "./validators/faction_deck_validator";
import { RuleEffectValidator } from "./validators/rule_effect_validator";

export class ContentValidator {
  static readonly R2A_REQUIRED_FACTION_COUNT = 4;

  private _ctx: ContentValidationContext;
  private _cards: CardTargetValidator;
  private _rules: RuleEffectValidator;
  private _events: EventNarrativeValidator;
  private _decks: FactionDeckValidator;

  constructor() {
    this._ctx = new ContentValidationContext();
    this._cards = new CardTargetValidator(this._ctx);
    this._rules = new RuleEffectValidator(this._ctx);
    this._events = new EventNarrativeValidator(this._ctx);
    this._decks = new FactionDeckValidator(this._ctx);
  }

  reset(): void {
    this._ctx.reset();
  }

  getReport(): ContentValidationReport {
    return this._ctx.report;
  }

  addIssue(issue: ContentIssue): void {
    this._ctx.report.addIssue(issue);
  }

  validateManifest(data: unknown, path: string): boolean {
    if (!isPlainObject(data)) {
      this._ctx.report.addError(
        ContentIssue.CODE_INVALID_DOCUMENT,
        path,
        "",
        "",
        "",
        "Manifest root must be an object.",
      );
      return false;
    }
    this._ctx.readRequiredString(data, "pack_id", path, "", "");
    this._ctx.readRequiredInt(data, "content_revision", path, "", "", 0);
    this._ctx.readRequiredString(data, "default_locale", path, "", "");
    const files = this._ctx.readRequiredStringArray(data, "files", path, "", "");
    if (files.length === 0 && "files" in data) {
      this._ctx.report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        path,
        "files",
        "",
        "files",
        "Manifest 'files' must contain at least one content file.",
      );
    }
    return files.length > 0;
  }

  validateDocument(document: ContentDocument | null): boolean {
    if (document === null) {
      this._ctx.report.addError(
        ContentIssue.CODE_INVALID_DOCUMENT,
        "",
        "",
        "",
        "",
        "Content document could not be normalized.",
      );
      return false;
    }
    if (document.kind.length === 0) {
      this._ctx.report.addError(
        ContentIssue.CODE_MISSING_FIELD,
        document.sourceFile,
        "kind",
        "",
        "kind",
        "Content document must define a 'kind'.",
      );
      return false;
    }
    if (!ContentRegistries.DOCUMENT_KINDS.includes(document.kind)) {
      this._ctx.report.addError(
        ContentIssue.CODE_INVALID_ENUM,
        document.sourceFile,
        "kind",
        "",
        "kind",
        `Unsupported content document kind '${document.kind}'.`,
      );
      return false;
    }
    return true;
  }

  validateCardEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    return this._cards.validateCardEntry(data, file, path);
  }

  validateTargetEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    return this._cards.validateTargetEntry(data, file, path);
  }

  validateRulesEntry(data: Record<string, unknown>, file: string): boolean {
    return this._rules.validateRulesEntry(data, file);
  }

  validateEffectEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    return this._rules.validateEffectEntry(data, file, path);
  }

  validateTriggerEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    return this._rules.validateTriggerEntry(data, file, path);
  }

  validateEventEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    return this._events.validateEventEntry(data, file, path);
  }

  validateRankEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    return this._events.validateRankEntry(data, file, path);
  }

  validateBranchEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    return this._events.validateBranchEntry(data, file, path);
  }

  validateLineageEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    return this._events.validateLineageEntry(data, file, path);
  }

  validateEndingEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    return this._events.validateEndingEntry(data, file, path);
  }

  validateFactionRelationEdge(data: Record<string, unknown>, file: string, path: string): boolean {
    return this._events.validateFactionRelationEdge(data, file, path);
  }

  validateFactionDeckEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    return this._decks.validateFactionDeckEntry(data, file, path);
  }

  validateReferences(): void {
    for (const record of this._ctx.eventEffectRefs) {
      const refs = Array.isArray(record.refs) ? (record.refs as string[]) : [];
      for (const effectRef of refs) {
        if (!this._ctx.effectIds.has(effectRef)) {
          this._ctx.report.addError(
            ContentIssue.CODE_DANGLING_REFERENCE,
            String(record.file ?? ""),
            String(record.path ?? ""),
            String(record.id ?? ""),
            "effects",
            `Event references unknown effect '${effectRef}'.`,
            { missing_ref: effectRef },
          );
        }
      }
    }

    for (const record of this._ctx.faceUpEffectRefs) {
      const effectKind = String(record.kind ?? "next_month_effects");
      const refs = Array.isArray(record.refs) ? (record.refs as string[]) : [];
      for (const effectRef of refs) {
        if (!this._ctx.effectIds.has(effectRef)) {
          this._ctx.report.addError(
            ContentIssue.CODE_DANGLING_REFERENCE,
            String(record.file ?? ""),
            String(record.path ?? ""),
            String(record.id ?? ""),
            effectKind,
            `Faction face-up card references unknown effect '${effectRef}'.`,
            { missing_ref: effectRef },
          );
        }
      }
    }

    for (const record of this._ctx.factionRelationRefs) {
      const factionRef = String(record.faction_id ?? "");
      if (!this._ctx.factionDeckIds.has(factionRef)) {
        this._ctx.report.addError(
          ContentIssue.CODE_DANGLING_REFERENCE,
          String(record.file ?? ""),
          String(record.path ?? ""),
          "",
          "faction_id",
          `Faction relation references unknown faction '${factionRef}'.`,
          { missing_ref: factionRef },
        );
      }
    }

    for (const record of this._ctx.lineageFactionRefs) {
      const factionRef = String(record.ref ?? "");
      if (!this._ctx.factionDeckIds.has(factionRef)) {
        this._ctx.report.addError(
          ContentIssue.CODE_DANGLING_REFERENCE,
          String(record.file ?? ""),
          String(record.path ?? ""),
          String(record.id ?? ""),
          "initial_stance",
          `Lineage references unknown faction '${factionRef}'.`,
          { missing_ref: factionRef },
        );
      }
    }

    for (const record of this._ctx.cardTargetRefs) {
      const refs = Array.isArray(record.refs) ? (record.refs as string[]) : [];
      for (const targetRef of refs) {
        if (!this._ctx.targetIds.has(targetRef)) {
          this._ctx.report.addError(
            ContentIssue.CODE_DANGLING_REFERENCE,
            String(record.file ?? ""),
            `${String(record.path ?? "")}.allowed_target_refs`,
            String(record.id ?? ""),
            "allowed_target_refs",
            `Card references unknown placement target '${targetRef}'.`,
            { missing_ref: targetRef },
          );
        }
      }
    }

    for (const record of this._ctx.cardEffectRefs) {
      const refs = Array.isArray(record.refs) ? (record.refs as string[]) : [];
      for (const effectRef of refs) {
        if (!this._ctx.effectIds.has(effectRef)) {
          this._ctx.report.addError(
            ContentIssue.CODE_DANGLING_REFERENCE,
            String(record.file ?? ""),
            `${String(record.path ?? "")}.effect_refs`,
            String(record.id ?? ""),
            "effect_refs",
            `Card references unknown effect '${effectRef}'.`,
            { missing_ref: effectRef },
          );
        }
      }
    }

    for (const record of this._ctx.targetEffectRefs) {
      const refs = Array.isArray(record.refs) ? (record.refs as string[]) : [];
      for (const effectRef of refs) {
        if (!this._ctx.effectIds.has(effectRef)) {
          this._ctx.report.addError(
            ContentIssue.CODE_DANGLING_REFERENCE,
            String(record.file ?? ""),
            `${String(record.path ?? "")}.effect_refs`,
            String(record.id ?? ""),
            "effect_refs",
            `Placement target references unknown effect '${effectRef}'.`,
            { missing_ref: effectRef },
          );
        }
      }
    }

    for (const record of this._ctx.effectCardRefs) {
      const ref = String(record.ref ?? "");
      if (!this._ctx.cardIds.has(ref)) {
        this._ctx.report.addError(
          ContentIssue.CODE_DANGLING_REFERENCE,
          String(record.file ?? ""),
          `${String(record.path ?? "")}.params.card_id`,
          String(record.id ?? ""),
          "params.card_id",
          `Effect references unknown card '${ref}'.`,
          { missing_ref: ref },
        );
      }
    }

    for (const record of this._ctx.effectFactionRefs) {
      const ref = String(record.ref ?? "");
      if (!this._ctx.factionDeckIds.has(ref)) {
        this._ctx.report.addError(
          ContentIssue.CODE_DANGLING_REFERENCE,
          String(record.file ?? ""),
          `${String(record.path ?? "")}.params.faction_id`,
          String(record.id ?? ""),
          "params.faction_id",
          `Effect references unknown faction '${ref}'.`,
          { missing_ref: ref },
        );
      }
    }

    for (const record of this._ctx.cardTriggerRefs) {
      const triggerRefs = Array.isArray(record.refs) ? (record.refs as string[]) : [];
      if (triggerRefs.length === 0) continue;
      if (this._ctx.triggerIds.size === 0) {
        this._ctx.report.addWarning(
          ContentIssue.CODE_DANGLING_REFERENCE,
          String(record.file ?? ""),
          `${String(record.path ?? "")}.trigger_refs`,
          String(record.id ?? ""),
          "trigger_refs",
          "卡牌引用了不存在的触发器：内容包未登记任何触发器。",
          { missing_refs: [...triggerRefs] },
        );
        continue;
      }
      for (const triggerRef of triggerRefs) {
        if (!this._ctx.triggerIds.has(triggerRef)) {
          this._ctx.report.addError(
            ContentIssue.CODE_DANGLING_REFERENCE,
            String(record.file ?? ""),
            `${String(record.path ?? "")}.trigger_refs`,
            String(record.id ?? ""),
            "trigger_refs",
            `Card references unknown trigger '${triggerRef}'.`,
            { missing_ref: triggerRef },
          );
        }
      }
    }

    for (const record of this._ctx.targetCardRefs) {
      const refs = Array.isArray(record.refs) ? (record.refs as string[]) : [];
      for (const cardRef of refs) {
        if (!this._ctx.cardIds.has(cardRef)) {
          this._ctx.report.addError(
            ContentIssue.CODE_DANGLING_REFERENCE,
            String(record.file ?? ""),
            `${String(record.path ?? "")}.accepts.card_ids`,
            String(record.id ?? ""),
            "accepts.card_ids",
            `Placement target references unknown card '${cardRef}'.`,
            { missing_ref: cardRef },
          );
        }
      }
    }

    for (const record of this._ctx.factionDeckCardRefs) {
      const refs = Array.isArray(record.refs) ? (record.refs as string[]) : [];
      for (const cardRef of refs) {
        if (!this._ctx.cardIds.has(cardRef)) {
          this._ctx.report.addError(
            ContentIssue.CODE_DANGLING_REFERENCE,
            String(record.file ?? ""),
            `${String(record.path ?? "")}.ordered_card_ids`,
            String(record.id ?? ""),
            "ordered_card_ids",
            `Faction deck references unknown card '${cardRef}'.`,
            { missing_ref: cardRef },
          );
        }
      }
    }

    const sharedCommonIds: string[] = [];
    let sharedCommonFaction = "";
    for (const record of this._ctx.factionDeckV2Records) {
      const factionId = String(record.id ?? "");
      const file = String(record.file ?? "");
      const path = String(record.path ?? "");
      const commonIds = Array.isArray(record.common_card_ids)
        ? (record.common_card_ids as string[])
        : [];
      if (sharedCommonFaction.length === 0) {
        sharedCommonFaction = factionId;
        for (const cardId of commonIds) {
          sharedCommonIds.push(String(cardId));
        }
      } else if (
        commonIds.length !== sharedCommonIds.length ||
        commonIds.some((id, idx) => id !== sharedCommonIds[idx])
      ) {
        this._ctx.report.addError(
          ContentIssue.CODE_INVALID_VALUE,
          file,
          `${path}.initial_entries`,
          factionId,
          "common",
          `Faction '${factionId}' common-card sequence must match faction '${sharedCommonFaction}'.`,
        );
      }

      const allRefs = Array.isArray(record.all_refs)
        ? (record.all_refs as Record<string, unknown>[])
        : [];
      for (const refRecord of allRefs) {
        const cardRef = String(refRecord.ref ?? "");
        if (!this._ctx.cardIds.has(cardRef)) {
          this._ctx.report.addError(
            ContentIssue.CODE_DANGLING_REFERENCE,
            file,
            String(refRecord.path ?? path),
            factionId,
            String(refRecord.role ?? "initial_entries"),
            `Faction deck references unknown card '${cardRef}'.`,
            { missing_ref: cardRef },
          );
        }
      }

      const ownerRefs = Array.isArray(record.owner_refs)
        ? (record.owner_refs as Record<string, unknown>[])
        : [];
      for (const ownerRecord of ownerRefs) {
        const ownerCardId = String(ownerRecord.ref ?? "");
        if (!this._ctx.cardIds.has(ownerCardId)) continue;
        const cardOwner = this._ctx.cardOwners.get(ownerCardId) ?? {};
        const role = String(ownerRecord.role ?? "");
        if ("expected_owner" in ownerRecord) {
          const actualOwner =
            role === "common"
              ? String(cardOwner.deck_owner ?? "")
              : String(cardOwner.faction_id ?? "");
          const expectedOwner = String(ownerRecord.expected_owner ?? "");
          if (actualOwner !== expectedOwner) {
            this._ctx.report.addError(
              ContentIssue.CODE_INVALID_VALUE,
              file,
              String(ownerRecord.path ?? path),
              factionId,
              role,
              `Card '${ownerCardId}' owner '${actualOwner}' does not match expected owner '${expectedOwner}'.`,
            );
          }
        }
        if ("expected_card_type" in ownerRecord) {
          const actualCardType = String(cardOwner.card_type ?? "");
          const expectedCardType = String(ownerRecord.expected_card_type ?? "");
          if (actualCardType !== expectedCardType) {
            this._ctx.report.addError(
              ContentIssue.CODE_INVALID_VALUE,
              file,
              String(ownerRecord.path ?? path),
              factionId,
              role,
              `Empty-role reference '${ownerCardId}' must resolve to card type '${expectedCardType}'.`,
            );
          }
        }
      }
    }

    if (
      this._ctx.factionDeckV2Records.length > 0 &&
      this._ctx.factionDeckV2Records.length !== ContentValidator.R2A_REQUIRED_FACTION_COUNT
    ) {
      const firstRecord = this._ctx.factionDeckV2Records[0] ?? {};
      this._ctx.report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        String(firstRecord.file ?? ""),
        String(firstRecord.path ?? ""),
        "",
        "faction_decks",
        `Version 2 faction deck set must define all four factions; found ${this._ctx.factionDeckV2Records.length}.`,
      );
    }
  }

  validateSections(
    hasRules: boolean,
    cardCount: number,
    targetCount: number,
    endingCount = 0,
  ): void {
    if (!hasRules) {
      this._ctx.report.addError(
        ContentIssue.CODE_MISSING_SECTION,
        "",
        "rules",
        "",
        "rules",
        "Content pack does not define a rules document.",
      );
    }
    if (cardCount === 0) {
      this._ctx.report.addWarning(
        ContentIssue.CODE_EMPTY_CONTENT,
        "",
        "cards",
        "",
        "cards",
        "Content pack contains no valid card definitions.",
      );
    }
    if (targetCount === 0) {
      this._ctx.report.addWarning(
        ContentIssue.CODE_EMPTY_CONTENT,
        "",
        "targets",
        "",
        "targets",
        "Content pack contains no valid placement target definitions.",
      );
    }
    if (endingCount === 0) {
      this._ctx.report.addWarning(
        ContentIssue.CODE_EMPTY_CONTENT,
        "",
        "endings",
        "",
        "endings",
        "Content pack contains no valid ending definitions.",
      );
    }
  }
}
