// Source: Myriad_Ruin/src/cards/content/validators/event_narrative_validator.gd

import { isPlainObject } from "../../gdcompat";
import { ContentIssue } from "../content_issue";
import { ContentRegistries } from "../content_registries";
import { ContentUtils } from "../content_utils";
import { RankBranchDefinition } from "../rank_branch_definition";
import { ContentValidatorBase } from "./content_validator_base";

export class EventNarrativeValidator extends ContentValidatorBase {
  validateEventEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    const eventId = this._readRequiredString(data, "id", file, path, "");
    if (eventId.length === 0) return false;
    if (this._ctx.eventIds.has(eventId)) {
      this._report.addError(
        ContentIssue.CODE_DUPLICATE_ID,
        file,
        `${path}.id`,
        eventId,
        "id",
        `Duplicate event id '${eventId}'.`,
      );
      return false;
    }
    this._ctx.eventIds.set(eventId, true);

    let valid = true;
    for (const textField of ["display_name", "category", "display_text"]) {
      if (this._readRequiredString(data, textField, file, path, eventId).length === 0) {
        valid = false;
      }
    }

    const trigger = this._readRequiredDictionary(data, "trigger", file, path, eventId);
    if (!("trigger" in data) || !isPlainObject(data.trigger)) {
      valid = false;
    }
    if ("min_pollution" in trigger) {
      const pollutionValue = trigger.min_pollution;
      if (!isPlainObject(pollutionValue)) {
        this._report.addError(
          ContentIssue.CODE_INVALID_TYPE,
          file,
          `${path}.trigger.min_pollution`,
          eventId,
          "min_pollution",
          "min_pollution must be a faction-to-threshold object.",
        );
        valid = false;
      } else {
        for (const [factionId, threshold] of Object.entries(pollutionValue)) {
          if (
            !ContentRegistries.FACTION_IDS.includes(factionId) ||
            !ContentUtils.isInteger(threshold) ||
            Math.trunc(Number(threshold)) < 0
          ) {
            this._report.addError(
              ContentIssue.CODE_INVALID_VALUE,
              file,
              `${path}.trigger.min_pollution.${factionId}`,
              eventId,
              "min_pollution",
              "Pollution trigger requires a supported faction and non-negative integer threshold.",
            );
            valid = false;
          }
        }
      }
    }

    for (const thresholdField of ["min_exposure", "min_month"]) {
      if (
        thresholdField in trigger &&
        (!ContentUtils.isInteger(trigger[thresholdField]) ||
          Math.trunc(Number(trigger[thresholdField])) < 0)
      ) {
        this._report.addError(
          ContentIssue.CODE_INVALID_RANGE,
          file,
          `${path}.trigger.${thresholdField}`,
          eventId,
          thresholdField,
          `${thresholdField} must be a non-negative integer.`,
        );
        valid = false;
      }
    }

    const acceptCost = this._readRequiredDictionary(data, "accept_cost", file, path, eventId);
    if (!("accept_cost" in data) || !isPlainObject(data.accept_cost)) {
      valid = false;
    }
    const hasHandType = "hand_type" in acceptCost;
    const hasHandCount = "count" in acceptCost;
    for (const [costName, costValue] of Object.entries(acceptCost)) {
      let costFieldValid = true;
      if (costName === "money") {
        if (!ContentUtils.isInteger(costValue) || Math.trunc(Number(costValue)) < 0) {
          costFieldValid = false;
        }
      } else if (costName === "hand_type") {
        if (typeof costValue !== "string" || costValue !== "contact") {
          costFieldValid = false;
        }
      } else if (costName === "count") {
        if (!ContentUtils.isInteger(costValue) || Math.trunc(Number(costValue)) < 0) {
          costFieldValid = false;
        }
      } else {
        costFieldValid = false;
      }
      if (!costFieldValid) {
        this._report.addError(
          ContentIssue.CODE_INVALID_VALUE,
          file,
          `${path}.accept_cost.${costName}`,
          eventId,
          "accept_cost",
          `Unsupported or invalid event cost field '${costName}'.`,
        );
        valid = false;
      }
    }

    if (hasHandType !== hasHandCount) {
      this._report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        file,
        `${path}.accept_cost`,
        eventId,
        "accept_cost",
        "hand_type and count must be specified together.",
      );
      valid = false;
    }

    const acceptEffects = this._readRequiredStringArray(
      data,
      "accept_effects",
      file,
      path,
      eventId,
    );
    const declineEffects = this._readRequiredStringArray(
      data,
      "decline_effects",
      file,
      path,
      eventId,
    );
    const acceptText = this._readOptionalString(data, "accept_text", "", file, path, eventId);
    const declineText = this._readOptionalString(data, "decline_text", "", file, path, eventId);
    this._readOptionalString(data, "notes", "", file, path, eventId);

    const declaredWeight = ContentUtils.isInteger(data.per_month_weight)
      ? Math.trunc(Number(data.per_month_weight))
      : 0;
    if (declineEffects.length === 0 && declineText.length === 0 && declaredWeight > 0) {
      this._report.addError(
        ContentIssue.CODE_MISSING_FIELD,
        file,
        `${path}.decline_text`,
        eventId,
        "decline_text",
        "An effect-free decline requires decline_text.",
      );
      valid = false;
    }
    if (acceptEffects.length === 0 && acceptText.length === 0 && declaredWeight > 0) {
      this._report.addError(
        ContentIssue.CODE_MISSING_FIELD,
        file,
        `${path}.accept_text`,
        eventId,
        "accept_text",
        "An effect-free accept requires accept_text.",
      );
      valid = false;
    }

    this._ctx.eventEffectRefs.push({
      id: eventId,
      file,
      path: `${path}.accept_effects`,
      refs: acceptEffects,
    });
    this._ctx.eventEffectRefs.push({
      id: eventId,
      file,
      path: `${path}.decline_effects`,
      refs: declineEffects,
    });

    if (!("attribute_check" in data)) {
      this._report.addError(
        ContentIssue.CODE_MISSING_FIELD,
        file,
        `${path}.attribute_check`,
        eventId,
        "attribute_check",
        "Event requires attribute_check, which may be null.",
      );
      valid = false;
    }
    const checkValue = data.attribute_check ?? null;
    if (checkValue !== null) {
      if (!isPlainObject(checkValue)) {
        this._report.addError(
          ContentIssue.CODE_INVALID_TYPE,
          file,
          `${path}.attribute_check`,
          eventId,
          "attribute_check",
          "attribute_check must be null or an object.",
        );
        valid = false;
      } else {
        const attribute = this._readRequiredString(
          checkValue,
          "attribute",
          file,
          `${path}.attribute_check`,
          eventId,
        );
        if (!ContentRegistries.attributeIds().includes(attribute)) {
          this._report.addError(
            ContentIssue.CODE_INVALID_ENUM,
            file,
            `${path}.attribute_check.attribute`,
            eventId,
            "attribute",
            `Unsupported event check attribute '${attribute}'.`,
          );
          valid = false;
        }
        const difficulty = checkValue.difficulty;
        if (!ContentUtils.isInteger(difficulty) || Math.trunc(Number(difficulty)) < 0) {
          this._report.addError(
            ContentIssue.CODE_INVALID_RANGE,
            file,
            `${path}.attribute_check.difficulty`,
            eventId,
            "difficulty",
            "Event check difficulty must be a non-negative integer.",
          );
          valid = false;
        }
      }
    }

    this._readOptionalBool(data, "one_shot", false, file, path, eventId);
    this._readRequiredInt(data, "per_month_weight", file, path, eventId, 0);
    if (
      !("per_month_weight" in data) ||
      !ContentUtils.isInteger(data.per_month_weight) ||
      Math.trunc(Number(data.per_month_weight)) < 0
    ) {
      valid = false;
    }
    return valid;
  }

  validateRankEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    const rankId = this._readRequiredString(data, "id", file, path, "");
    let valid = rankId.length > 0;
    const factionId = this._readRequiredString(data, "faction_id", file, path, rankId);
    if (!ContentRegistries.FACTION_IDS.includes(factionId)) {
      this._report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        file,
        `${path}.faction_id`,
        rankId,
        "faction_id",
        "Unknown faction id in rank definition.",
      );
      valid = false;
    }
    const tierId = this._readRequiredString(data, "tier_id", file, path, rankId);
    if (!ContentRegistries.RANK_TIERS.includes(tierId)) {
      this._report.addError(
        ContentIssue.CODE_INVALID_ENUM,
        file,
        `${path}.tier_id`,
        rankId,
        "tier_id",
        "Unsupported rank tier.",
      );
      valid = false;
    }
    this._readRequiredString(data, "display_name", file, path, rankId);
    this._readOptionalInt(data, "tier_index", 0, file, path, rankId, 0);
    this._readOptionalInt(data, "required_branches", 0, file, path, rankId, 0);
    this._readOptionalDictionary(data, "upgrade_cost", file, path, rankId);
    this._readOptionalDictionary(data, "permissions", file, path, rankId);
    if (this._ctx.rankIds.has(rankId)) {
      this._report.addError(
        ContentIssue.CODE_DUPLICATE_ID,
        file,
        `${path}.id`,
        rankId,
        "id",
        "Duplicate rank id.",
      );
      valid = false;
    }
    this._ctx.rankIds.set(rankId, true);
    return valid;
  }

  validateBranchEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    const branchId = this._readRequiredString(data, "id", file, path, "");
    if (branchId.length === 0) return false;
    if (this._ctx.branchIds.has(branchId)) {
      this._report.addError(
        ContentIssue.CODE_DUPLICATE_ID,
        file,
        `${path}.id`,
        branchId,
        "id",
        "Duplicate branch id.",
      );
      return false;
    }
    this._ctx.branchIds.set(branchId, true);
    let valid = true;
    const factionId = this._readRequiredString(data, "faction_id", file, path, branchId);
    if (!ContentRegistries.FACTION_IDS.includes(factionId)) {
      this._report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        file,
        `${path}.faction_id`,
        branchId,
        "faction_id",
        "Unknown faction id in branch definition.",
      );
      valid = false;
    }
    const tierId = this._readRequiredString(data, "tier_id", file, path, branchId);
    if (!ContentRegistries.RANK_TIERS.includes(tierId)) {
      this._report.addError(
        ContentIssue.CODE_INVALID_ENUM,
        file,
        `${path}.tier_id`,
        branchId,
        "tier_id",
        "Unsupported branch tier.",
      );
      valid = false;
    }
    this._readRequiredString(data, "display_name", file, path, branchId);
    this._readOptionalString(data, "kind", "entry", file, path, branchId);
    this._readOptionalString(data, "description", "", file, path, branchId);
    const completion = this._readOptionalString(
      data,
      "completion",
      RankBranchDefinition.COMPLETION_AUTO,
      file,
      path,
      branchId,
    );
    if (
      completion !== RankBranchDefinition.COMPLETION_AUTO &&
      completion !== RankBranchDefinition.COMPLETION_CLAIM
    ) {
      this._report.addError(
        ContentIssue.CODE_INVALID_ENUM,
        file,
        `${path}.completion`,
        branchId,
        "completion",
        "completion must be auto or claim.",
      );
      valid = false;
    }
    this._readOptionalDictionary(data, "condition", file, path, branchId);
    this._readOptionalDictionary(data, "rewards", file, path, branchId);
    return valid;
  }

  validateLineageEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    const lineageId = this._readRequiredString(data, "id", file, path, "");
    if (lineageId.length === 0) return false;
    if (!this._isLineageId(lineageId)) {
      this._report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        file,
        `${path}.id`,
        lineageId,
        "id",
        "Lineage id must use the lineage.<lowercase_slug> namespace.",
      );
      return false;
    }
    if (this._ctx.lineageIds.has(lineageId)) {
      this._report.addError(
        ContentIssue.CODE_DUPLICATE_ID,
        file,
        `${path}.id`,
        lineageId,
        "id",
        `Duplicate lineage id '${lineageId}'.`,
      );
      return false;
    }
    this._ctx.lineageIds.set(lineageId, true);

    let valid = true;
    // 2026-11-28：家世只决定属性；trait/drawback/opening_dark_card 改可选（与 Godot 同步）
    for (const textField of ["display_name", "opening_text"]) {
      if (this._readRequiredString(data, textField, file, path, lineageId).length === 0) {
        valid = false;
      }
    }
    if (typeof data.opening_dark_card === "string") { // 只有类型错才报（字段本身可选）
      this._report.addError(
        ContentIssue.CODE_MISSING_FIELD,
        file,
        `${path}.opening_dark_card`,
        lineageId,
        "opening_dark_card",
        "Missing required boolean field 'opening_dark_card'.",
      );
      valid = false;
    } else if (typeof data.opening_dark_card !== "boolean") {
      this._report.addError(
        ContentIssue.CODE_INVALID_TYPE,
        file,
        `${path}.opening_dark_card`,
        lineageId,
        "opening_dark_card",
        "Field 'opening_dark_card' must be a boolean.",
      );
      valid = false;
    }

    const attributes = this._readRequiredDictionary(data, "attributes", file, path, lineageId);
    if (!("attributes" in data) || !isPlainObject(data.attributes)) {
      valid = false;
    }
    const attributeKeys = ContentRegistries.attributeIds();
    for (const attributeKey of attributeKeys) {
      if (!(attributeKey in attributes)) {
        this._report.addError(
          ContentIssue.CODE_MISSING_FIELD,
          file,
          `${path}.attributes.${attributeKey}`,
          lineageId,
          attributeKey,
          `Missing required lineage attribute '${attributeKey}'.`,
        );
        valid = false;
      } else if (!ContentUtils.isInteger(attributes[attributeKey])) {
        this._report.addError(
          ContentIssue.CODE_INVALID_INTEGER,
          file,
          `${path}.attributes.${attributeKey}`,
          lineageId,
          attributeKey,
          `Lineage attribute '${attributeKey}' must be an integer.`,
        );
        valid = false;
      } else if (Math.trunc(Number(attributes[attributeKey])) < 0) {
        this._report.addError(
          ContentIssue.CODE_INVALID_RANGE,
          file,
          `${path}.attributes.${attributeKey}`,
          lineageId,
          attributeKey,
          `Lineage attribute '${attributeKey}' must be >= 0.`,
          { value: Math.trunc(Number(attributes[attributeKey])), min: 0 },
        );
        valid = false;
      }
    }
    for (const extraAttributeKey of Object.keys(attributes)) {
      if (!attributeKeys.includes(extraAttributeKey)) {
        this._report.addError(
          ContentIssue.CODE_INVALID_VALUE,
          file,
          `${path}.attributes.${extraAttributeKey}`,
          lineageId,
          "attributes",
          `Unsupported lineage attribute '${extraAttributeKey}'.`,
        );
        valid = false;
      }
    }

    const stance = this._readRequiredDictionary(data, "initial_stance", file, path, lineageId);
    if (!("initial_stance" in data) || !isPlainObject(data.initial_stance)) {
      valid = false;
    }
    for (const [factionId, stanceValue] of Object.entries(stance)) {
      if (typeof stanceValue !== "string" || stanceValue.length === 0) {
        this._report.addError(
          ContentIssue.CODE_INVALID_TYPE,
          file,
          `${path}.initial_stance.${factionId}`,
          lineageId,
          "initial_stance",
          `Initial stance for '${factionId}' must be a non-empty string.`,
        );
        valid = false;
      } else {
        this._ctx.lineageFactionRefs.push({
          id: lineageId,
          file,
          path: `${path}.initial_stance.${factionId}`,
          ref: factionId,
        });
      }
    }

    const initialUnlockedFaction = this._readOptionalString(
      data,
      "initial_unlocked_faction",
      "",
      file,
      path,
      lineageId,
    );
    if (initialUnlockedFaction.length > 0) {
      if (!ContentRegistries.FACTION_IDS.includes(initialUnlockedFaction)) {
        this._report.addError(
          ContentIssue.CODE_INVALID_VALUE,
          file,
          `${path}.initial_unlocked_faction`,
          lineageId,
          "initial_unlocked_faction",
          "Initial unlocked faction must be one of the four MVP factions.",
          { value: initialUnlockedFaction },
        );
        valid = false;
      } else {
        this._ctx.lineageFactionRefs.push({
          id: lineageId,
          file,
          path: `${path}.initial_unlocked_faction`,
          ref: initialUnlockedFaction,
        });
      }
    }
    return valid;
  }

  validateEndingEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    const endingId = this._readRequiredString(data, "id", file, path, "");
    if (endingId.length === 0) return false;
    if (!this._isEndingId(endingId)) {
      this._report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        file,
        `${path}.id`,
        endingId,
        "id",
        "Ending id must use the ending.<lowercase_slug> namespace.",
      );
      return false;
    }
    if (this._ctx.endingIds.has(endingId)) {
      this._report.addError(
        ContentIssue.CODE_DUPLICATE_ID,
        file,
        `${path}.id`,
        endingId,
        "id",
        `Duplicate ending id '${endingId}'.`,
      );
      return false;
    }
    this._ctx.endingIds.set(endingId, true);

    let valid = true;
    const outcomeName = this._readRequiredString(data, "outcome_name", file, path, endingId);
    if (outcomeName.length === 0) {
      valid = false;
    } else if (this._ctx.endingOutcomeNames.has(outcomeName)) {
      this._report.addError(
        ContentIssue.CODE_DUPLICATE_ID,
        file,
        `${path}.outcome_name`,
        outcomeName,
        "outcome_name",
        `Duplicate ending outcome_name '${outcomeName}'.`,
      );
      valid = false;
    } else {
      this._ctx.endingOutcomeNames.set(outcomeName, true);
    }

    const category = this._readRequiredString(data, "category", file, path, endingId);
    if (category.length === 0) {
      valid = false;
    } else if (!ContentRegistries.ENDING_CATEGORIES.includes(category)) {
      this._report.addError(
        ContentIssue.CODE_INVALID_ENUM,
        file,
        `${path}.category`,
        category,
        "category",
        "Ending category must be one of victory/failure/withdraw.",
      );
      valid = false;
    }

    for (const textField of ["title", "body"]) {
      if (this._readRequiredString(data, textField, file, path, endingId).length === 0) {
        valid = false;
      }
    }
    return valid;
  }

  validateFactionRelationEdge(data: Record<string, unknown>, file: string, path: string): boolean {
    const factionA = this._readRequiredString(data, "faction_a", file, path, "");
    const factionB = this._readRequiredString(data, "faction_b", file, path, "");
    if (factionA.length === 0 || factionB.length === 0) return false;
    let supported = true;
    for (const factionId of [factionA, factionB]) {
      if (ContentRegistries.FACTION_IDS.includes(factionId)) continue;
      this._report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        file,
        path,
        "",
        "faction_id",
        "Faction relation must reference one of the four MVP factions.",
        { value: factionId },
      );
      supported = false;
    }
    if (!supported) return false;
    if (factionA === factionB) {
      this._report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        file,
        path,
        "",
        "faction_b",
        "Faction relation edges cannot contain a self-loop.",
        { faction_id: factionA },
      );
      return false;
    }
    const pair = [factionA, factionB].sort();
    const pairKey = `${pair[0] ?? ""}|${pair[1] ?? ""}`;
    if (this._ctx.factionRelationPairs.has(pairKey)) {
      this._report.addError(
        ContentIssue.CODE_DUPLICATE_ID,
        file,
        path,
        "",
        "edges",
        `Duplicate faction relation edge '${pair[0] ?? ""}' - '${pair[1] ?? ""}'.`,
      );
      return false;
    }
    this._ctx.factionRelationPairs.set(pairKey, true);
    this._ctx.factionRelationRefs.push({
      faction_id: factionA,
      file,
      path: `${path}.faction_a`,
    });
    this._ctx.factionRelationRefs.push({
      faction_id: factionB,
      file,
      path: `${path}.faction_b`,
    });
    return true;
  }

  private _isEndingId(value: string): boolean {
    return this._isSlugWithPrefix(value, "ending.");
  }

  private _isLineageId(value: string): boolean {
    return this._isSlugWithPrefix(value, "lineage.");
  }

  private _isSlugWithPrefix(value: string, prefix: string): boolean {
    if (!value.startsWith(prefix)) return false;
    const slug = value.slice(prefix.length);
    if (slug.length === 0 || slug.toLowerCase() !== slug) return false;
    for (let index = 0; index < slug.length; index++) {
      const code = slug.charCodeAt(index);
      const isLower = code >= 97 && code <= 122;
      const isDigit = code >= 48 && code <= 57;
      if (!isLower && !isDigit && code !== 95 && code !== 45) {
        return false;
      }
    }
    const firstCode = slug.charCodeAt(0);
    return firstCode >= 97 && firstCode <= 122;
  }
}
