// Source: Myriad_Ruin/src/cards/content/validators/content_validation_context.gd

import { deepClone, isPlainObject } from "../../gdcompat";
import { ContentIssue } from "../content_issue";
import { ContentUtils } from "../content_utils";
import { ContentValidationReport } from "../content_validation_report";

export class ContentValidationContext {
  report: ContentValidationReport = new ContentValidationReport();

  cardIds: Map<string, boolean> = new Map();
  cardOwners: Map<string, Record<string, unknown>> = new Map();
  targetIds: Map<string, boolean> = new Map();
  effectIds: Map<string, boolean> = new Map();
  triggerIds: Map<string, boolean> = new Map();
  cardTargetRefs: Record<string, unknown>[] = [];
  cardEffectRefs: Record<string, unknown>[] = [];
  cardTriggerRefs: Record<string, unknown>[] = [];
  targetCardRefs: Record<string, unknown>[] = [];
  targetEffectRefs: Record<string, unknown>[] = [];
  effectCardRefs: Record<string, unknown>[] = [];
  effectFactionRefs: Record<string, unknown>[] = [];
  eventEffectRefs: Record<string, unknown>[] = [];
  faceUpEffectRefs: Record<string, unknown>[] = [];
  eventIds: Map<string, boolean> = new Map();
  factionDeckIds: Map<string, boolean> = new Map();
  lineageIds: Map<string, boolean> = new Map();
  endingIds: Map<string, boolean> = new Map();
  rankIds: Map<string, boolean> = new Map();
  branchIds: Map<string, boolean> = new Map();
  endingOutcomeNames: Map<string, boolean> = new Map();
  lineageFactionRefs: Record<string, unknown>[] = [];
  factionRelationRefs: Record<string, unknown>[] = [];
  factionRelationPairs: Map<string, boolean> = new Map();
  factionDeckCardRefs: Record<string, unknown>[] = [];
  factionDeckV2Records: Record<string, unknown>[] = [];
  factionDeckV2EntryIds: Map<string, boolean> = new Map();
  rulesSeen = false;

  constructor() {
    this.reset();
  }

  reset(): void {
    this.report = new ContentValidationReport();
    this.cardIds.clear();
    this.cardOwners.clear();
    this.targetIds.clear();
    this.effectIds.clear();
    this.triggerIds.clear();
    this.cardTargetRefs = [];
    this.cardEffectRefs = [];
    this.cardTriggerRefs = [];
    this.targetCardRefs = [];
    this.targetEffectRefs = [];
    this.effectCardRefs = [];
    this.effectFactionRefs = [];
    this.eventEffectRefs = [];
    this.faceUpEffectRefs = [];
    this.eventIds.clear();
    this.factionDeckIds.clear();
    this.lineageIds.clear();
    this.endingIds.clear();
    this.rankIds.clear();
    this.branchIds.clear();
    this.endingOutcomeNames.clear();
    this.lineageFactionRefs = [];
    this.factionRelationRefs = [];
    this.factionRelationPairs.clear();
    this.factionDeckCardRefs = [];
    this.factionDeckV2Records = [];
    this.factionDeckV2EntryIds.clear();
    this.rulesSeen = false;
  }

  readRequiredString(
    data: Record<string, unknown>,
    field: string,
    file: string,
    path: string,
    entityId: string,
  ): string {
    if (!(field in data)) {
      this.report.addError(
        ContentIssue.CODE_MISSING_FIELD,
        file,
        this.joinPath(path, field),
        entityId,
        field,
        `Missing required field '${field}'.`,
      );
      return "";
    }
    const value = data[field];
    if (typeof value !== "string") {
      this.report.addError(
        ContentIssue.CODE_INVALID_TYPE,
        file,
        this.joinPath(path, field),
        entityId,
        field,
        `Field '${field}' must be a string.`,
      );
      return "";
    }
    if (value.length === 0) {
      this.report.addError(
        ContentIssue.CODE_MISSING_FIELD,
        file,
        this.joinPath(path, field),
        entityId,
        field,
        `Field '${field}' must not be empty.`,
      );
    }
    return value;
  }

  readOptionalString(
    data: Record<string, unknown>,
    field: string,
    defaultValue: string,
    file: string,
    path: string,
    entityId: string,
  ): string {
    if (!(field in data)) {
      return defaultValue;
    }
    const value = data[field];
    if (typeof value !== "string") {
      this.report.addError(
        ContentIssue.CODE_INVALID_TYPE,
        file,
        this.joinPath(path, field),
        entityId,
        field,
        `Field '${field}' must be a string.`,
      );
      return defaultValue;
    }
    return value;
  }

  readRequiredInt(
    data: Record<string, unknown>,
    field: string,
    file: string,
    path: string,
    entityId: string,
    minValue: number,
  ): number {
    if (!(field in data)) {
      this.report.addError(
        ContentIssue.CODE_MISSING_FIELD,
        file,
        this.joinPath(path, field),
        entityId,
        field,
        `Missing required integer field '${field}'.`,
      );
      return 0;
    }
    return this.readIntValue(data[field], field, 0, file, path, entityId, minValue);
  }

  readOptionalInt(
    data: Record<string, unknown>,
    field: string,
    defaultValue: number,
    file: string,
    path: string,
    entityId: string,
    minValue: number,
  ): number {
    if (!(field in data)) {
      return defaultValue;
    }
    return this.readIntValue(data[field], field, defaultValue, file, path, entityId, minValue);
  }

  readOptionalNumber(
    data: Record<string, unknown>,
    field: string,
    defaultValue: number,
    file: string,
  ): number {
    if (!(field in data)) {
      return defaultValue;
    }
    const value = data[field];
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
    this.report.addError(
      ContentIssue.CODE_INVALID_TYPE,
      file,
      this.joinPath("", field),
      "",
      field,
      `Field '${field}' must be a number.`,
    );
    return defaultValue;
  }

  readOptionalIntArray(
    data: Record<string, unknown>,
    field: string,
    defaultValue: number[],
    file: string,
  ): number[] {
    if (!(field in data)) {
      return [...defaultValue];
    }
    const value = data[field];
    if (!Array.isArray(value)) {
      this.report.addError(
        ContentIssue.CODE_INVALID_TYPE,
        file,
        this.joinPath("", field),
        "",
        field,
        `Field '${field}' must be an array of integers.`,
      );
      return [...defaultValue];
    }
    const result: number[] = [];
    for (let index = 0; index < value.length; index++) {
      if (!ContentUtils.isInteger(value[index])) {
        this.report.addError(
          ContentIssue.CODE_INVALID_INTEGER,
          file,
          this.joinPath(field, String(index)),
          "",
          field,
          `Field '${field}[${index}] must be an integer.`,
        );
        continue;
      }
      result.push(Math.trunc(Number(value[index])));
    }
    return result;
  }

  readIntValue(
    value: unknown,
    field: string,
    defaultValue: number,
    file: string,
    path: string,
    entityId: string,
    minValue: number,
  ): number {
    if (!ContentUtils.isInteger(value)) {
      this.report.addError(
        ContentIssue.CODE_INVALID_INTEGER,
        file,
        this.joinPath(path, field),
        entityId,
        field,
        `Field '${field}' must be an integer.`,
      );
      return defaultValue;
    }
    const number = Math.trunc(Number(value));
    if (number < minValue) {
      this.report.addError(
        ContentIssue.CODE_INVALID_RANGE,
        file,
        this.joinPath(path, field),
        entityId,
        field,
        `Field '${field}' must be >= ${minValue}.`,
        { value: number, min: minValue },
      );
      return defaultValue;
    }
    return number;
  }

  readOptionalBool(
    data: Record<string, unknown>,
    field: string,
    defaultValue: boolean,
    file: string,
    path: string,
    entityId: string,
  ): boolean {
    if (!(field in data)) {
      return defaultValue;
    }
    const value = data[field];
    if (typeof value !== "boolean") {
      this.report.addError(
        ContentIssue.CODE_INVALID_TYPE,
        file,
        this.joinPath(path, field),
        entityId,
        field,
        `Field '${field}' must be a boolean.`,
      );
      return defaultValue;
    }
    return value;
  }

  readRequiredStringArray(
    data: Record<string, unknown>,
    field: string,
    file: string,
    path: string,
    entityId: string,
  ): string[] {
    if (!(field in data)) {
      this.report.addError(
        ContentIssue.CODE_MISSING_FIELD,
        file,
        this.joinPath(path, field),
        entityId,
        field,
        `Missing required array field '${field}'.`,
      );
      return [];
    }
    return this.readStringArrayValue(data[field], field, file, path, entityId);
  }

  readOptionalStringArray(
    data: Record<string, unknown>,
    field: string,
    file: string,
    path: string,
    entityId: string,
  ): string[] {
    if (!(field in data)) {
      return [];
    }
    return this.readStringArrayValue(data[field], field, file, path, entityId);
  }

  readStringArrayValue(
    value: unknown,
    field: string,
    file: string,
    path: string,
    entityId: string,
  ): string[] {
    const result: string[] = [];
    if (!Array.isArray(value)) {
      this.report.addError(
        ContentIssue.CODE_INVALID_TYPE,
        file,
        this.joinPath(path, field),
        entityId,
        field,
        `Field '${field}' must be an array of strings.`,
      );
      return result;
    }
    for (let index = 0; index < value.length; index++) {
      const item = value[index];
      if (typeof item !== "string" || item.length === 0) {
        this.report.addError(
          ContentIssue.CODE_INVALID_TYPE,
          file,
          `${this.joinPath(path, field)}[${index}]`,
          entityId,
          field,
          `Array '${field}' must contain only non-empty strings.`,
        );
        continue;
      }
      result.push(item);
    }
    return result;
  }

  readRequiredDictionary(
    data: Record<string, unknown>,
    field: string,
    file: string,
    path: string,
    entityId: string,
  ): Record<string, unknown> {
    if (!(field in data)) {
      this.report.addError(
        ContentIssue.CODE_MISSING_FIELD,
        file,
        this.joinPath(path, field),
        entityId,
        field,
        `Missing required object field '${field}'.`,
      );
      return {};
    }
    const value = data[field];
    if (!isPlainObject(value)) {
      this.report.addError(
        ContentIssue.CODE_INVALID_TYPE,
        file,
        this.joinPath(path, field),
        entityId,
        field,
        `Field '${field}' must be an object.`,
      );
      return {};
    }
    return value;
  }

  readOptionalDictionary(
    data: Record<string, unknown>,
    field: string,
    file: string,
    path: string,
    entityId: string,
  ): Record<string, unknown> {
    if (!(field in data)) {
      return {};
    }
    const value = data[field];
    if (!isPlainObject(value)) {
      this.report.addError(
        ContentIssue.CODE_INVALID_TYPE,
        file,
        this.joinPath(path, field),
        entityId,
        field,
        `Field '${field}' must be an object.`,
      );
      return {};
    }
    return value;
  }

  readOptionalDictionaryArray(
    data: Record<string, unknown>,
    field: string,
    file: string,
    path: string,
    entityId: string,
  ): Record<string, unknown>[] {
    const result: Record<string, unknown>[] = [];
    if (!(field in data)) {
      return result;
    }
    const value = data[field];
    if (!Array.isArray(value)) {
      this.report.addError(
        ContentIssue.CODE_INVALID_TYPE,
        file,
        this.joinPath(path, field),
        entityId,
        field,
        `Field '${field}' must be an array of objects.`,
      );
      return result;
    }
    for (let index = 0; index < value.length; index++) {
      const item = value[index];
      if (!isPlainObject(item)) {
        this.report.addError(
          ContentIssue.CODE_INVALID_TYPE,
          file,
          `${this.joinPath(path, field)}[${index}]`,
          entityId,
          field,
          `Array '${field}' must contain only objects.`,
        );
        continue;
      }
      result.push(deepClone(item));
    }
    return result;
  }

  joinPath(path: string, field: string): string {
    if (path.length === 0) {
      return field;
    }
    return `${path}.${field}`;
  }
}
