// Source: Myriad_Ruin/src/cards/content/content_validation_report.gd

import { ContentIssue } from "./content_issue";

export class ContentValidationReport {
  issues: ContentIssue[] = [];

  addIssue(issue: ContentIssue | null): void {
    if (issue === null) return;
    this.issues.push(issue);
  }

  addError(
    code: string,
    file: string,
    path: string,
    id: string,
    field: string,
    message: string,
    details: Record<string, unknown> = {},
  ): void {
    this.issues.push(
      ContentIssue.create(code, ContentIssue.SEVERITY_ERROR, file, path, id, field, message, details),
    );
  }

  addWarning(
    code: string,
    file: string,
    path: string,
    id: string,
    field: string,
    message: string,
    details: Record<string, unknown> = {},
  ): void {
    this.issues.push(
      ContentIssue.create(code, ContentIssue.SEVERITY_WARNING, file, path, id, field, message, details),
    );
  }

  errors(): ContentIssue[] {
    return this.issues.filter((issue) => issue.isError()).map((issue) => issue.duplicateIssue());
  }

  warnings(): ContentIssue[] {
    return this.issues.filter((issue) => issue.isWarning()).map((issue) => issue.duplicateIssue());
  }

  errorCount(): number {
    let count = 0;
    for (const issue of this.issues) {
      if (issue.isError()) count += 1;
    }
    return count;
  }

  warningCount(): number {
    let count = 0;
    for (const issue of this.issues) {
      if (issue.isWarning()) count += 1;
    }
    return count;
  }

  hasErrors(): boolean {
    return this.errorCount() > 0;
  }

  isOk(): boolean {
    return !this.hasErrors();
  }

  toDictionary(): Record<string, unknown> {
    return {
      ok: this.isOk(),
      error_count: this.errorCount(),
      warning_count: this.warningCount(),
      issues: this.issues.map((issue) => issue.toDictionary()),
    };
  }

  duplicateReport(): ContentValidationReport {
    const copy = new ContentValidationReport();
    for (const issue of this.issues) {
      copy.issues.push(issue.duplicateIssue());
    }
    return copy;
  }
}
