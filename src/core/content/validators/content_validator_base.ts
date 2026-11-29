// Source: Myriad_Ruin/src/cards/content/validators/content_validator_base.gd

import { ContentIssue } from "../content_issue";
import { ContentRegistries } from "../content_registries";
import { ContentUtils } from "../content_utils";
import type { ContentValidationReport } from "../content_validation_report";
import type { ContentValidationContext } from "./content_validation_context";

export class ContentValidatorBase {
  protected _ctx: ContentValidationContext;

  constructor(context: ContentValidationContext) {
    this._ctx = context;
  }

  protected get _report(): ContentValidationReport {
    return this._ctx.report;
  }

  protected _readRequiredString(
    data: Record<string, unknown>,
    field: string,
    file: string,
    path: string,
    entityId: string,
  ): string {
    return this._ctx.readRequiredString(data, field, file, path, entityId);
  }

  protected _readOptionalString(
    data: Record<string, unknown>,
    field: string,
    defaultValue: string,
    file: string,
    path: string,
    entityId: string,
  ): string {
    return this._ctx.readOptionalString(data, field, defaultValue, file, path, entityId);
  }

  protected _readRequiredInt(
    data: Record<string, unknown>,
    field: string,
    file: string,
    path: string,
    entityId: string,
    minValue: number,
  ): number {
    return this._ctx.readRequiredInt(data, field, file, path, entityId, minValue);
  }

  protected _readOptionalInt(
    data: Record<string, unknown>,
    field: string,
    defaultValue: number,
    file: string,
    path: string,
    entityId: string,
    minValue: number,
  ): number {
    return this._ctx.readOptionalInt(data, field, defaultValue, file, path, entityId, minValue);
  }

  protected _readOptionalNumber(
    data: Record<string, unknown>,
    field: string,
    defaultValue: number,
    file: string,
  ): number {
    return this._ctx.readOptionalNumber(data, field, defaultValue, file);
  }

  protected _readOptionalIntArray(
    data: Record<string, unknown>,
    field: string,
    defaultValue: number[],
    file: string,
  ): number[] {
    return this._ctx.readOptionalIntArray(data, field, defaultValue, file);
  }

  protected _readOptionalBool(
    data: Record<string, unknown>,
    field: string,
    defaultValue: boolean,
    file: string,
    path: string,
    entityId: string,
  ): boolean {
    return this._ctx.readOptionalBool(data, field, defaultValue, file, path, entityId);
  }

  protected _readRequiredStringArray(
    data: Record<string, unknown>,
    field: string,
    file: string,
    path: string,
    entityId: string,
  ): string[] {
    return this._ctx.readRequiredStringArray(data, field, file, path, entityId);
  }

  protected _readOptionalStringArray(
    data: Record<string, unknown>,
    field: string,
    file: string,
    path: string,
    entityId: string,
  ): string[] {
    return this._ctx.readOptionalStringArray(data, field, file, path, entityId);
  }

  protected _readRequiredDictionary(
    data: Record<string, unknown>,
    field: string,
    file: string,
    path: string,
    entityId: string,
  ): Record<string, unknown> {
    return this._ctx.readRequiredDictionary(data, field, file, path, entityId);
  }

  protected _readOptionalDictionary(
    data: Record<string, unknown>,
    field: string,
    file: string,
    path: string,
    entityId: string,
  ): Record<string, unknown> {
    return this._ctx.readOptionalDictionary(data, field, file, path, entityId);
  }

  protected _readOptionalDictionaryArray(
    data: Record<string, unknown>,
    field: string,
    file: string,
    path: string,
    entityId: string,
  ): Record<string, unknown>[] {
    return this._ctx.readOptionalDictionaryArray(data, field, file, path, entityId);
  }

  protected _joinPath(path: string, field: string): string {
    return this._ctx.joinPath(path, field);
  }

  protected _validateCheckSpec(
    spec: Record<string, unknown>,
    file: string,
    path: string,
    entityId: string,
  ): void {
    if (Object.keys(spec).length === 0) {
      return;
    }
    if (String(spec.random ?? "") === "none") {
      if (Object.keys(spec).length === 1) {
        return;
      }
      this._report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        file,
        path,
        entityId,
        "check_spec",
        "Legacy random:none cannot contain additional check fields.",
      );
      return;
    }
    const kind = String(spec.type ?? "");
    if (kind !== "threshold" && kind !== "probability") {
      this._report.addError(
        ContentIssue.CODE_INVALID_ENUM,
        file,
        `${path}.type`,
        entityId,
        "type",
        "check_spec.type must be threshold or probability.",
      );
      return;
    }
    if ("chance_percent" in spec) {
      const chance = spec.chance_percent;
      if (
        typeof chance !== "number" ||
        !Number.isFinite(chance) ||
        chance < 0.0 ||
        chance > 100.0
      ) {
        this._report.addError(
          ContentIssue.CODE_INVALID_RANGE,
          file,
          `${path}.chance_percent`,
          entityId,
          "chance_percent",
          "chance_percent must be a number from 0 to 100.",
        );
      }
      if (kind === "probability") {
        return;
      }
    }
    const attr = spec.attribute;
    if (!("attribute" in spec) || typeof attr !== "string" || attr.length === 0) {
      this._report.addError(
        ContentIssue.CODE_MISSING_FIELD,
        file,
        `${path}.attribute`,
        entityId,
        "attribute",
        "Threshold/formula checks require an attribute.",
      );
    } else {
      if (!ContentRegistries.attributeIds().includes(attr)) {
        this._report.addError(
          ContentIssue.CODE_INVALID_ENUM,
          file,
          `${path}.attribute`,
          entityId,
          "attribute",
          `Unsupported check attribute '${attr}'.`,
        );
      }
    }
    const difficulty = spec.difficulty;
    if (
      !("difficulty" in spec) ||
      !ContentUtils.isInteger(difficulty) ||
      Math.trunc(Number(difficulty)) < 0
    ) {
      this._report.addError(
        ContentIssue.CODE_INVALID_RANGE,
        file,
        `${path}.difficulty`,
        entityId,
        "difficulty",
        "Check difficulty must be a non-negative integer.",
      );
    }
  }
}
