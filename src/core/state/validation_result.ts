// Source: Myriad_Ruin/src/cards/runtime/validation_result.gd

import { deepClone } from "../gdcompat";

export class ValidationResult {
  ok = true;
  code = "";
  messageKey = "";
  blocking = false;
  details: Record<string, unknown> = {};

  static success(details: Record<string, unknown> = {}): ValidationResult {
    const result = new ValidationResult();
    result.ok = true;
    result.details = deepClone(details);
    return result;
  }

  static failure(code: string, details: Record<string, unknown> = {}): ValidationResult {
    const result = new ValidationResult();
    result.ok = false;
    result.code = code;
    result.messageKey = `error.${code.toLowerCase()}`;
    result.blocking = true;
    result.details = deepClone(details);
    return result;
  }

  toDictionary(): Record<string, unknown> {
    return {
      ok: this.ok,
      code: this.code,
      message_key: this.messageKey,
      blocking: this.blocking,
      details: deepClone(this.details),
    };
  }
}
