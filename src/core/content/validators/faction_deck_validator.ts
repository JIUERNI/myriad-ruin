// Source: Myriad_Ruin/src/cards/content/validators/faction_deck_validator.gd

import { isPlainObject } from "../../gdcompat";
import { ContentIssue } from "../content_issue";
import { ContentRegistries } from "../content_registries";
import { ContentUtils } from "../content_utils";
import { ContentValidatorBase } from "./content_validator_base";

export class FactionDeckValidator extends ContentValidatorBase {
  validateFactionDeckEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    const factionId = this._readRequiredString(data, "faction_id", file, path, "");
    if (factionId.length === 0) return false;
    if (this._ctx.factionDeckIds.has(factionId)) {
      this._report.addError(
        ContentIssue.CODE_DUPLICATE_ID,
        file,
        `${path}.faction_id`,
        factionId,
        "faction_id",
        `Duplicate faction deck id '${factionId}'.`,
      );
      return false;
    }

    const versionValue = data.schema_version ?? 1;
    if (!ContentUtils.isInteger(versionValue)) {
      this._report.addError(
        ContentIssue.CODE_INVALID_INTEGER,
        file,
        `${path}.schema_version`,
        factionId,
        "schema_version",
        "Faction deck schema_version must be an integer.",
      );
      return false;
    }
    const schemaVersion = Math.trunc(Number(versionValue));
    if (schemaVersion !== 1 && schemaVersion !== 2) {
      this._report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        file,
        `${path}.schema_version`,
        factionId,
        "schema_version",
        `Unsupported faction deck schema_version '${schemaVersion}'.`,
      );
      return false;
    }

    const hasV2Fields =
      "initial_entries" in data || "initial_composition" in data || "upgrade_special_pool" in data;
    if (schemaVersion === 1 && hasV2Fields) {
      this._report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        file,
        `${path}.schema_version`,
        factionId,
        "schema_version",
        "Version 2 faction deck fields require an explicit schema_version: 2.",
      );
      return false;
    }

    if (schemaVersion === 2) {
      this._ctx.factionDeckIds.set(factionId, true);
      return this._validateV2FactionDeckEntry(data, file, path, factionId);
    }

    const cardPool = this._readOptionalDictionary(data, "card_pool", file, path, factionId);
    for (const [typeText, countValue] of Object.entries(cardPool)) {
      if (!ContentRegistries.CARD_TYPES.includes(typeText)) {
        this._report.addError(
          ContentIssue.CODE_INVALID_ENUM,
          file,
          `${path}.card_pool.${typeText}`,
          factionId,
          "card_pool",
          `Unsupported card type '${typeText}' in card_pool.`,
        );
        continue;
      }
      if (!ContentUtils.isInteger(countValue)) {
        this._report.addError(
          ContentIssue.CODE_INVALID_INTEGER,
          file,
          `${path}.card_pool.${typeText}`,
          factionId,
          "card_pool",
          `Card pool count for '${typeText}' must be an integer.`,
        );
      } else if (Math.trunc(Number(countValue)) < 0) {
        this._report.addError(
          ContentIssue.CODE_INVALID_RANGE,
          file,
          `${path}.card_pool.${typeText}`,
          factionId,
          "card_pool",
          `Card pool count for '${typeText}' must be >= 0.`,
          { value: Math.trunc(Number(countValue)), min: 0 },
        );
      }
    }

    const orderedCardIds = this._readOptionalStringArray(
      data,
      "ordered_card_ids",
      file,
      path,
      factionId,
    );
    this._readOptionalInt(data, "draw_per_month", 1, file, path, factionId, 0);
    this._readOptionalBool(data, "refill_on_empty", true, file, path, factionId);

    if (Object.keys(cardPool).length === 0 && orderedCardIds.length === 0) {
      this._report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        file,
        path,
        factionId,
        "card_pool",
        "Faction deck must define card_pool or ordered_card_ids.",
      );
    }

    this._ctx.factionDeckIds.set(factionId, true);
    this._ctx.factionDeckCardRefs.push({
      id: factionId,
      file,
      path,
      refs: orderedCardIds,
    });
    return true;
  }

  private _validateV2FactionDeckEntry(
    data: Record<string, unknown>,
    file: string,
    path: string,
    factionId: string,
  ): boolean {
    let valid = true;
    const composition = this._readRequiredDictionary(
      data,
      "initial_composition",
      file,
      path,
      factionId,
    );
    const expectedComposition: Record<string, number> = {
      common: 5,
      special: 2,
      empty: 3,
    };
    for (const [role, expectedCount] of Object.entries(expectedComposition)) {
      const countValue = composition[role];
      if (!ContentUtils.isInteger(countValue) || Math.trunc(Number(countValue)) !== expectedCount) {
        this._report.addError(
          ContentIssue.CODE_INVALID_VALUE,
          file,
          `${path}.initial_composition.${role}`,
          factionId,
          "initial_composition",
          `Faction '${factionId}' requires ${expectedCount} '${role}' entries.`,
        );
        valid = false;
      }
    }
    for (const role of Object.keys(composition)) {
      if (!(role in expectedComposition)) {
        this._report.addError(
          ContentIssue.CODE_INVALID_VALUE,
          file,
          `${path}.initial_composition.${role}`,
          factionId,
          "initial_composition",
          `Unsupported initial deck role '${role}'.`,
        );
        valid = false;
      }
    }

    const entriesValue = data.initial_entries;
    let entries: unknown[] = [];
    if (Array.isArray(entriesValue)) {
      entries = entriesValue;
    } else {
      this._report.addError(
        ContentIssue.CODE_INVALID_TYPE,
        file,
        `${path}.initial_entries`,
        factionId,
        "initial_entries",
        "Version 2 faction decks require an initial_entries array.",
      );
      valid = false;
    }

    const roleCounts: Record<string, number> = { common: 0, special: 0, empty: 0 };
    const entryIds: Set<string> = new Set();
    const baseCardIds: string[] = [];
    const commonCardIds: string[] = [];
    const emptyCardIds: string[] = [];
    const ownerRefs: Record<string, unknown>[] = [];
    const allRefs: Record<string, unknown>[] = [];

    for (let index = 0; index < entries.length; index++) {
      const entryValue = entries[index];
      const entryPath = `${path}.initial_entries[${index}]`;
      if (!isPlainObject(entryValue)) {
        this._report.addError(
          ContentIssue.CODE_INVALID_TYPE,
          file,
          entryPath,
          factionId,
          "initial_entries",
          "Initial deck entries must be objects.",
        );
        valid = false;
        continue;
      }
      const entryId = this._readRequiredString(entryValue, "entry_id", file, entryPath, factionId);
      if (entryId.length > 0) {
        if (entryIds.has(entryId) || this._ctx.factionDeckV2EntryIds.has(entryId)) {
          this._report.addError(
            ContentIssue.CODE_DUPLICATE_ID,
            file,
            `${entryPath}.entry_id`,
            factionId,
            "entry_id",
            `Duplicate entry_id '${entryId}' in the version 2 faction deck set.`,
          );
          valid = false;
        }
        entryIds.add(entryId);
        this._ctx.factionDeckV2EntryIds.set(entryId, true);
      }

      const role = this._readRequiredString(entryValue, "role", file, entryPath, factionId);
      if (!(role in roleCounts)) {
        this._report.addError(
          ContentIssue.CODE_INVALID_ENUM,
          file,
          `${entryPath}.role`,
          factionId,
          "role",
          `Unsupported initial deck role '${role}'.`,
        );
        valid = false;
      } else {
        roleCounts[role] = (roleCounts[role] ?? 0) + 1;
      }

      const cardId = this._readRequiredString(entryValue, "card_id", file, entryPath, factionId);
      if (cardId.length === 0) {
        valid = false;
      } else {
        baseCardIds.push(cardId);
        allRefs.push({ ref: cardId, path: `${entryPath}.card_id`, role });
        if (role === "common") {
          commonCardIds.push(cardId);
          ownerRefs.push({
            ref: cardId,
            path: `${entryPath}.card_id`,
            role,
            expected_owner: "shared",
          });
        } else if (role === "special") {
          ownerRefs.push({
            ref: cardId,
            path: `${entryPath}.card_id`,
            role,
            expected_owner: factionId,
          });
        } else if (role === "empty") {
          emptyCardIds.push(cardId);
          ownerRefs.push({
            ref: cardId,
            path: `${entryPath}.card_id`,
            role,
            expected_card_type: "empty",
          });
        }
      }
    }

    for (const [role, expectedCount] of Object.entries(expectedComposition)) {
      const actualCount = roleCounts[role] ?? 0;
      if (actualCount !== expectedCount) {
        this._report.addError(
          ContentIssue.CODE_INVALID_VALUE,
          file,
          `${path}.initial_entries`,
          factionId,
          "initial_entries",
          `Faction '${factionId}' has ${actualCount} '${role}' entries; expected ${expectedCount}.`,
        );
        valid = false;
      }
    }

    if (
      emptyCardIds.length === 3 &&
      !(emptyCardIds[0] === emptyCardIds[1] && emptyCardIds[1] === emptyCardIds[2])
    ) {
      this._report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        file,
        `${path}.initial_entries`,
        factionId,
        "initial_entries",
        "The three empty entries must reference one shared empty card definition.",
      );
      valid = false;
    }

    const upgradeValue = data.upgrade_special_pool;
    let upgradePool: unknown[] = [];
    if (Array.isArray(upgradeValue)) {
      upgradePool = upgradeValue;
    } else {
      this._report.addError(
        ContentIssue.CODE_INVALID_TYPE,
        file,
        `${path}.upgrade_special_pool`,
        factionId,
        "upgrade_special_pool",
        "Version 2 faction decks require an upgrade_special_pool array (empty until content is confirmed).",
      );
      valid = false;
    }

    const upgradeIds: Set<string> = new Set();
    for (let index = 0; index < upgradePool.length; index++) {
      const rawUpgradeId = upgradePool[index];
      const upgradeId = typeof rawUpgradeId === "string" ? rawUpgradeId : "";
      const upgradePath = `${path}.upgrade_special_pool[${index}]`;
      if (upgradeId.length === 0) {
        this._report.addError(
          ContentIssue.CODE_INVALID_TYPE,
          file,
          upgradePath,
          factionId,
          "upgrade_special_pool",
          "Upgrade special references must be non-empty strings.",
        );
        valid = false;
        continue;
      }
      if (upgradeIds.has(upgradeId)) {
        this._report.addError(
          ContentIssue.CODE_DUPLICATE_ID,
          file,
          upgradePath,
          factionId,
          "upgrade_special_pool",
          `Upgrade special '${upgradeId}' occurs more than once.`,
        );
        valid = false;
      }
      upgradeIds.add(upgradeId);
      if (baseCardIds.includes(upgradeId)) {
        this._report.addError(
          ContentIssue.CODE_INVALID_VALUE,
          file,
          upgradePath,
          factionId,
          "upgrade_special_pool",
          `Upgrade special '${upgradeId}' is already in the initial deck.`,
        );
        valid = false;
      }
      allRefs.push({ ref: upgradeId, path: upgradePath, role: "upgrade_special" });
      ownerRefs.push({
        ref: upgradeId,
        path: upgradePath,
        role: "upgrade_special",
        expected_owner: factionId,
      });
    }

    this._readOptionalInt(data, "draw_per_month", 2, file, path, factionId, 0);
    this._readOptionalBool(data, "refill_on_empty", false, file, path, factionId);
    this._ctx.factionDeckV2Records.push({
      id: factionId,
      file,
      path,
      common_card_ids: commonCardIds,
      all_refs: allRefs,
      owner_refs: ownerRefs,
    });
    return valid;
  }
}
