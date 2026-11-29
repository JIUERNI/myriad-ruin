// Source: Myriad_Ruin/src/cards/runtime/run_flags.gd

import { isPlainObject, toInt } from "../gdcompat";

export class RunFlags {
  static readonly PREFIX_FACTION_NEXT_AUDIT = "faction_next_audit:";
  static readonly PREFIX_FACE_UP_DISABLED_MONTH = "faction_face_up_disabled_month:";
  static readonly PREFIX_PENDING_DARK_SEED = "pending_dark_seed:";
  static readonly PREFIX_FACTION_NEXT_AUDIT_KIND = "faction_next_audit_kind:";
  static readonly PREFIX_NO_DRAW_MONTH = "faction_no_draw_month:";
  static readonly PREFIX_NEXT_MONTH_PREVIEW = "faction_next_month_preview:";
  static readonly PREFIX_LAST_MONTH = "last_month:";
  static readonly PREFIX_LOCATION_CLOSED_UNTIL = "location_closed_until:";
  static readonly PREFIX_FACTION_RELATION = "faction_relation:";

  static readonly ALL_PREFIXES: readonly string[] = [
    RunFlags.PREFIX_FACTION_NEXT_AUDIT,
    RunFlags.PREFIX_FACE_UP_DISABLED_MONTH,
    RunFlags.PREFIX_PENDING_DARK_SEED,
    RunFlags.PREFIX_FACTION_NEXT_AUDIT_KIND,
    RunFlags.PREFIX_NO_DRAW_MONTH,
    RunFlags.PREFIX_NEXT_MONTH_PREVIEW,
    RunFlags.PREFIX_LAST_MONTH,
    RunFlags.PREFIX_LOCATION_CLOSED_UNTIL,
    RunFlags.PREFIX_FACTION_RELATION,
  ];

  protected _flags: Record<string, unknown>;

  constructor(flags: Record<string, unknown>) {
    this._flags = flags;
  }

  rebind(flags: Record<string, unknown>): void {
    this._flags = flags;
  }

  static dynamicKey(prefix: string, suffix: string): string {
    return `${prefix}${suffix}`;
  }

  value(key: string, defaultValue: unknown = null): unknown {
    return key in this._flags ? this._flags[key] : defaultValue;
  }

  setValue(key: string, newValue: unknown): void {
    this._flags[key] = newValue;
  }

  has(key: string): boolean {
    return key in this._flags;
  }

  erase(key: string): void {
    delete this._flags[key];
  }

  dictionary(key: string): Record<string, unknown> {
    const raw = this._flags[key];
    return isPlainObject(raw) ? raw : {};
  }

  array(key: string): unknown[] {
    const raw = this._flags[key];
    return Array.isArray(raw) ? raw : [];
  }

  intValue(key: string, defaultValue = 0): number {
    return toInt(this._flags[key], defaultValue);
  }
}
