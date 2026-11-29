// Source: Myriad_Ruin/src/cards/content/content_issue.gd

import { deepClone } from "../gdcompat";

export class ContentIssue {
  static readonly SEVERITY_ERROR = "error";
  static readonly SEVERITY_WARNING = "warning";

  static readonly CODE_FILE_NOT_FOUND = "file_not_found";
  static readonly CODE_READ_FAILED = "read_failed";
  static readonly CODE_PARSE_ERROR = "parse_error";
  static readonly CODE_INVALID_DOCUMENT = "invalid_document";
  static readonly CODE_MISSING_FIELD = "missing_field";
  static readonly CODE_INVALID_TYPE = "invalid_type";
  static readonly CODE_INVALID_ENUM = "invalid_enum";
  static readonly CODE_INVALID_INTEGER = "invalid_integer";
  static readonly CODE_INVALID_RANGE = "invalid_range";
  static readonly CODE_INVALID_VALUE = "invalid_value";
  static readonly CODE_DUPLICATE_ID = "duplicate_id";
  static readonly CODE_DUPLICATE_SECTION = "duplicate_section";
  static readonly CODE_DANGLING_REFERENCE = "dangling_reference";
  static readonly CODE_MISSING_SECTION = "missing_section";
  static readonly CODE_EMPTY_CONTENT = "empty_content";
  static readonly CODE_CONTENT_NOT_LOADED = "content_not_loaded";

  code = "";
  severity: string = ContentIssue.SEVERITY_ERROR;
  file = "";
  path = "";
  id = "";
  field = "";
  message = "";
  details: Record<string, unknown> = {};

  static create(
    code: string,
    severity: string,
    file: string,
    path: string,
    id: string,
    field: string,
    message: string,
    details: Record<string, unknown> = {},
  ): ContentIssue {
    const issue = new ContentIssue();
    issue.code = code;
    issue.severity = severity;
    issue.file = file;
    issue.path = path;
    issue.id = id;
    issue.field = field;
    issue.message = message;
    issue.details = details;
    return issue;
  }

  isError(): boolean {
    return this.severity === ContentIssue.SEVERITY_ERROR;
  }

  isWarning(): boolean {
    return this.severity === ContentIssue.SEVERITY_WARNING;
  }

  toDictionary(): Record<string, unknown> {
    return {
      code: this.code,
      severity: this.severity,
      file: this.file,
      path: this.path,
      id: this.id,
      field: this.field,
      message: this.message,
      details: deepClone(this.details),
    };
  }

  duplicateIssue(): ContentIssue {
    return ContentIssue.create(
      this.code,
      this.severity,
      this.file,
      this.path,
      this.id,
      this.field,
      this.message,
      deepClone(this.details),
    );
  }
}
