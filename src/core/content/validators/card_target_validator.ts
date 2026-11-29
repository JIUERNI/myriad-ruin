// Source: Myriad_Ruin/src/cards/content/validators/card_target_validator.gd

import { isPlainObject } from "../../gdcompat";
import { ResolutionTiming } from "../card_context_enum";
import { ContentIssue } from "../content_issue";
import { ContentRegistries } from "../content_registries";
import { ContentUtils } from "../content_utils";
import { ContentValidatorBase } from "./content_validator_base";

export class CardTargetValidator extends ContentValidatorBase {
  validateCardEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    const cardId = this._readRequiredString(data, "id", file, path, "");
    if (cardId.length === 0) return false;
    if (this._ctx.cardIds.has(cardId)) {
      this._report.addError(
        ContentIssue.CODE_DUPLICATE_ID,
        file,
        `${path}.id`,
        cardId,
        "id",
        `Duplicate card id '${cardId}'.`,
      );
      return false;
    }
    const cardType = this._readRequiredString(data, "type", file, path, cardId);
    if (cardType.length === 0) return false;
    if (!ContentRegistries.CARD_TYPES.includes(cardType)) {
      this._report.addError(
        ContentIssue.CODE_INVALID_ENUM,
        file,
        `${path}.type`,
        cardId,
        "type",
        `Unsupported card type '${cardType}'.`,
      );
      return false;
    }
    const titleKey = this._readRequiredString(data, "title_key", file, path, cardId);
    if (titleKey.length === 0) return false;

    this._readOptionalString(data, "text_key", "", file, path, cardId);
    this._readOptionalString(data, "art_key", "", file, path, cardId);
    this._readOptionalString(data, "subtype", "", file, path, cardId);
    this._readOptionalString(data, "slot_hint", "", file, path, cardId);
    this._readOptionalString(data, "limit_scope", "", file, path, cardId);
    this._readOptionalString(data, "hand_limit_group", "", file, path, cardId);
    this._readOptionalString(data, "reveal_rule", "", file, path, cardId);
    this._readOptionalStringArray(data, "tags", file, path, cardId);
    this._readOptionalStringArray(data, "required_tags", file, path, cardId);
    const allowedTargetRefs = this._readOptionalStringArray(
      data,
      "allowed_target_refs",
      file,
      path,
      cardId,
    );
    const effectRefs = this._readOptionalStringArray(data, "effect_refs", file, path, cardId);
    const triggerRefs = this._readOptionalStringArray(data, "trigger_refs", file, path, cardId);
    const targetKinds = this._readOptionalStringArray(
      data,
      "allowed_target_kinds",
      file,
      path,
      cardId,
    );
    for (const targetKind of targetKinds) {
      if (!ContentRegistries.TARGET_KINDS.includes(targetKind)) {
        this._report.addError(
          ContentIssue.CODE_INVALID_ENUM,
          file,
          `${path}.allowed_target_kinds`,
          cardId,
          "allowed_target_kinds",
          `Unsupported target kind '${targetKind}'.`,
        );
      }
    }

    this._readOptionalInt(data, "action_card_cost", 0, file, path, cardId, 0);
    this._readOptionalInt(data, "action_slot_cost", 0, file, path, cardId, 0);
    this._readOptionalInt(data, "money_cost", 0, file, path, cardId, 0);
    this._readOptionalInt(data, "exposure_on_insert", 0, file, path, cardId, -2147483648);
    this._readOptionalInt(data, "exposure_on_detonate", 0, file, path, cardId, -2147483648);
    this._readOptionalInt(data, "exposure_on_discover", 0, file, path, cardId, -2147483648);
    this._readOptionalInt(data, "exposure_on_resolve", 0, file, path, cardId, -2147483648);
    this._readOptionalInt(data, "per_month_limit", 0, file, path, cardId, 0);
    this._readOptionalInt(data, "global_limit", 0, file, path, cardId, 0);
    this._readOptionalBool(data, "unique", false, file, path, cardId);
    this._readOptionalBool(data, "face_up", true, file, path, cardId);
    this._readOptionalDictionary(data, "requirements", file, path, cardId);
    const checkSpec = this._readOptionalDictionary(data, "check_spec", file, path, cardId);
    this._validateCheckSpec(checkSpec, file, `${path}.check_spec`, cardId);
    const typeProfile = this._readOptionalDictionary(data, "type_profile", file, path, cardId);
    for (const effectKey of ["next_month_effects", "intervention_effects"]) {
      if (!(effectKey in typeProfile)) continue;
      if (cardType !== "faction_face_up") {
        this._report.addError(
          ContentIssue.CODE_INVALID_VALUE,
          file,
          `${path}.type_profile.${effectKey}`,
          cardId,
          effectKey,
          `${effectKey} is only supported on faction_face_up cards.`,
        );
      } else {
        const faceUpRefs = this._readOptionalStringArray(
          typeProfile,
          effectKey,
          file,
          `${path}.type_profile`,
          cardId,
        );
        this._ctx.faceUpEffectRefs.push({
          id: cardId,
          file,
          path: `${path}.type_profile.${effectKey}`,
          kind: effectKey,
          refs: faceUpRefs,
        });
      }
    }
    this._readOptionalDictionary(data, "metadata", file, path, cardId);
    this._readOptionalDictionaryArray(data, "acquisition_rules", file, path, cardId);

    this._ctx.cardIds.set(cardId, true);
    this._ctx.cardOwners.set(cardId, {
      faction_id: String(typeProfile.faction_id ?? ""),
      deck_owner: String(typeProfile.deck_owner ?? ""),
      card_type: cardType,
    });
    this._ctx.cardTargetRefs.push({ id: cardId, file, path, refs: allowedTargetRefs });
    this._ctx.cardEffectRefs.push({ id: cardId, file, path, refs: effectRefs });
    this._ctx.cardTriggerRefs.push({ id: cardId, file, path, refs: triggerRefs });
    return true;
  }

  validateTargetEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    const targetId = this._readRequiredString(data, "id", file, path, "");
    if (targetId.length === 0) return false;
    if (this._ctx.targetIds.has(targetId)) {
      this._report.addError(
        ContentIssue.CODE_DUPLICATE_ID,
        file,
        `${path}.id`,
        targetId,
        "id",
        `Duplicate placement target id '${targetId}'.`,
      );
      return false;
    }
    const targetKind = this._readRequiredString(data, "kind", file, path, targetId);
    if (targetKind.length === 0) return false;
    if (!ContentRegistries.TARGET_KINDS.includes(targetKind)) {
      this._report.addError(
        ContentIssue.CODE_INVALID_ENUM,
        file,
        `${path}.kind`,
        targetId,
        "kind",
        `Unsupported placement target kind '${targetKind}'.`,
      );
      return false;
    }
    const labelKey = this._readRequiredString(data, "label_key", file, path, targetId);
    if (labelKey.length === 0) return false;

    this._readOptionalString(data, "owner_id", "", file, path, targetId);
    this._readOptionalString(data, "sub_id", "", file, path, targetId);
    this._readOptionalInt(data, "capacity", 1, file, path, targetId, 0);

    const accepts = this._readRequiredDictionary(data, "accepts", file, path, targetId);
    const acceptsPath = `${path}.accepts`;
    const acceptsCardTypes = this._readOptionalStringArray(
      accepts,
      "card_types",
      file,
      acceptsPath,
      targetId,
    );
    for (const acceptedType of acceptsCardTypes) {
      if (!ContentRegistries.CARD_TYPES.includes(acceptedType)) {
        this._report.addError(
          ContentIssue.CODE_INVALID_ENUM,
          file,
          `${acceptsPath}.card_types`,
          targetId,
          "accepts.card_types",
          `Unsupported card type '${acceptedType}'.`,
        );
      }
    }
    const acceptsTags = this._readOptionalStringArray(accepts, "tags", file, acceptsPath, targetId);
    const acceptsCardIds = this._readOptionalStringArray(
      accepts,
      "card_ids",
      file,
      acceptsPath,
      targetId,
    );
    if (
      "accepts" in data &&
      acceptsCardTypes.length === 0 &&
      acceptsTags.length === 0 &&
      acceptsCardIds.length === 0
    ) {
      this._report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        file,
        acceptsPath,
        targetId,
        "accepts",
        "Target 'accepts' must define at least one of card_types, tags or card_ids.",
      );
    }

    const defaultTiming = ContentUtils.resolutionTimingToString(ResolutionTiming.ON_RESOLVE);
    const resolutionTiming = this._readOptionalString(
      data,
      "resolution_timing",
      defaultTiming,
      file,
      path,
      targetId,
    );
    if (!ContentRegistries.RESOLUTION_TIMINGS.includes(resolutionTiming)) {
      this._report.addError(
        ContentIssue.CODE_INVALID_ENUM,
        file,
        `${path}.resolution_timing`,
        targetId,
        "resolution_timing",
        `Unsupported resolution timing '${resolutionTiming}'.`,
      );
    }

    const requirements = this._readOptionalDictionary(data, "requirements", file, path, targetId);
    this._validateTargetRequirements(requirements, file, `${path}.requirements`, targetId);
    this._readOptionalDictionary(data, "cost_policy", file, path, targetId);
    const checkSpec = this._readOptionalDictionary(data, "check_spec", file, path, targetId);
    this._validateCheckSpec(checkSpec, file, `${path}.check_spec`, targetId);
    const effectRefs = this._readOptionalStringArray(data, "effect_refs", file, path, targetId);
    this._readOptionalDictionary(data, "visibility", file, path, targetId);

    this._ctx.targetIds.set(targetId, true);
    this._ctx.targetCardRefs.push({
      id: targetId,
      file,
      path,
      refs: acceptsCardIds,
    });
    this._ctx.targetEffectRefs.push({ id: targetId, file, path, refs: effectRefs });
    return true;
  }

  private _validateTargetRequirements(
    requirements: Record<string, unknown>,
    file: string,
    path: string,
    targetId: string,
  ): void {
    if ("month_interval" in requirements) {
      const rawInterval = requirements.month_interval;
      if (!isPlainObject(rawInterval)) {
        this._report.addError(
          ContentIssue.CODE_INVALID_TYPE,
          file,
          `${path}.month_interval`,
          targetId,
          "month_interval",
          "month_interval must be a dictionary.",
        );
      } else {
        if (!("type" in rawInterval)) {
          this._report.addError(
            ContentIssue.CODE_MISSING_FIELD,
            file,
            `${path}.month_interval.type`,
            targetId,
            "type",
            "month_interval requirement is missing its type.",
          );
        } else if (typeof rawInterval.type !== "string") {
          this._report.addError(
            ContentIssue.CODE_INVALID_TYPE,
            file,
            `${path}.month_interval.type`,
            targetId,
            "type",
            "Requirement type must be a string.",
          );
        } else if (rawInterval.type !== "month_interval") {
          this._report.addError(
            ContentIssue.CODE_INVALID_ENUM,
            file,
            `${path}.month_interval.type`,
            targetId,
            "type",
            "Requirement type must be month_interval.",
          );
        }

        if (!("flag_key" in rawInterval)) {
          this._report.addError(
            ContentIssue.CODE_MISSING_FIELD,
            file,
            `${path}.month_interval.flag_key`,
            targetId,
            "flag_key",
            "month_interval requires a non-empty flag_key string.",
          );
        } else if (typeof rawInterval.flag_key !== "string") {
          this._report.addError(
            ContentIssue.CODE_INVALID_TYPE,
            file,
            `${path}.month_interval.flag_key`,
            targetId,
            "flag_key",
            "month_interval flag_key must be a string.",
          );
        } else if (rawInterval.flag_key.length === 0) {
          this._report.addError(
            ContentIssue.CODE_INVALID_VALUE,
            file,
            `${path}.month_interval.flag_key`,
            targetId,
            "flag_key",
            "month_interval flag_key must not be empty.",
          );
        }

        if (!("interval" in rawInterval)) {
          this._report.addError(
            ContentIssue.CODE_MISSING_FIELD,
            file,
            `${path}.month_interval.interval`,
            targetId,
            "interval",
            "month_interval requires a positive interval.",
          );
        } else if (
          !ContentUtils.isInteger(rawInterval.interval) ||
          Math.trunc(Number(rawInterval.interval)) <= 0
        ) {
          this._report.addError(
            ContentIssue.CODE_INVALID_RANGE,
            file,
            `${path}.month_interval.interval`,
            targetId,
            "interval",
            "month_interval interval must be a positive integer.",
          );
        }
      }
    }

    if ("hand_type_limit" in requirements) {
      const rawHandLimit = requirements.hand_type_limit;
      if (!isPlainObject(rawHandLimit)) {
        this._report.addError(
          ContentIssue.CODE_INVALID_TYPE,
          file,
          `${path}.hand_type_limit`,
          targetId,
          "hand_type_limit",
          "hand_type_limit must be a dictionary.",
        );
      } else {
        if (!("type" in rawHandLimit)) {
          this._report.addError(
            ContentIssue.CODE_MISSING_FIELD,
            file,
            `${path}.hand_type_limit.type`,
            targetId,
            "type",
            "hand_type_limit requirement is missing its type.",
          );
        } else if (typeof rawHandLimit.type !== "string") {
          this._report.addError(
            ContentIssue.CODE_INVALID_TYPE,
            file,
            `${path}.hand_type_limit.type`,
            targetId,
            "type",
            "Requirement type must be a string.",
          );
        } else if (rawHandLimit.type !== "hand_type_limit") {
          this._report.addError(
            ContentIssue.CODE_INVALID_ENUM,
            file,
            `${path}.hand_type_limit.type`,
            targetId,
            "type",
            "Requirement type must be hand_type_limit.",
          );
        }

        if (!("hand_type" in rawHandLimit)) {
          this._report.addError(
            ContentIssue.CODE_MISSING_FIELD,
            file,
            `${path}.hand_type_limit.hand_type`,
            targetId,
            "hand_type",
            "hand_type_limit requires a hand_type.",
          );
        } else if (typeof rawHandLimit.hand_type !== "string") {
          this._report.addError(
            ContentIssue.CODE_INVALID_TYPE,
            file,
            `${path}.hand_type_limit.hand_type`,
            targetId,
            "hand_type",
            "hand_type must be a string.",
          );
        } else if (!ContentRegistries.HAND_TYPES.includes(rawHandLimit.hand_type)) {
          this._report.addError(
            ContentIssue.CODE_INVALID_ENUM,
            file,
            `${path}.hand_type_limit.hand_type`,
            targetId,
            "hand_type",
            "hand_type_limit hand_type must be action, person or dark.",
          );
        }

        if (!("limit" in rawHandLimit)) {
          this._report.addError(
            ContentIssue.CODE_MISSING_FIELD,
            file,
            `${path}.hand_type_limit.limit`,
            targetId,
            "limit",
            "hand_type_limit requires a positive limit.",
          );
        } else if (
          !ContentUtils.isInteger(rawHandLimit.limit) ||
          Math.trunc(Number(rawHandLimit.limit)) <= 0
        ) {
          this._report.addError(
            ContentIssue.CODE_INVALID_RANGE,
            file,
            `${path}.hand_type_limit.limit`,
            targetId,
            "limit",
            "hand_type_limit limit must be a positive integer.",
          );
        }
      }
    }
  }
}
