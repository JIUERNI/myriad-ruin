// Source: Myriad_Ruin/src/cards/content/content_load_result.gd

import type { ContentDB } from "./content_db";
import type { ContentIssue } from "./content_issue";
import type { ContentValidationReport } from "./content_validation_report";

export class ContentLoadResult {
  ok = false;
  db: ContentDB | null = null;
  revision = 0;
  errors: ContentIssue[] = [];
  warnings: ContentIssue[] = [];
  report: ContentValidationReport | null = null;

  isOk(): boolean {
    return this.ok;
  }

  toDictionary(): Record<string, unknown> {
    return {
      ok: this.ok,
      revision: this.revision,
      errors: this.errors.map((issue) => issue.toDictionary()),
      warnings: this.warnings.map((issue) => issue.toDictionary()),
    };
  }
}
