// Source: GDScript Array / Dictionary helper operations

export type AnyDict = Record<string, unknown>;

export function isPlainObject(value: unknown): value is AnyDict {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function asDict(value: unknown): AnyDict {
  return isPlainObject(value) ? value : {};
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function deepClone<T>(value: T): T {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => deepClone(item)) as unknown as T;
  }
  if (!isPlainObject(value)) {
    // Preserve class instances by reference, matching Godot Dictionary.duplicate(true)
    return value;
  }
  const src = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(src)) {
    out[key] = deepClone(src[key]);
  }
  return out as T;
}

/**
 * Godot `dict.merge(other, overwrite = false)`
 */
export function dictMerge<T extends Record<string, unknown>>(
  target: T,
  source: Record<string, unknown>,
  overwrite = false,
): T {
  for (const key of Object.keys(source)) {
    if (overwrite || !Object.prototype.hasOwnProperty.call(target, key)) {
      (target as Record<string, unknown>)[key] = source[key];
    }
  }
  return target;
}

/**
 * Godot `array.erase(value)` removes first matching element if present.
 */
export function arrayErase<T>(arr: T[], value: T): boolean {
  const idx = arr.indexOf(value);
  if (idx < 0) return false;
  arr.splice(idx, 1);
  return true;
}

export function arrayRemoveAt<T>(arr: T[], index: number): void {
  if (index >= 0 && index < arr.length) {
    arr.splice(index, 1);
  }
}

export function arrayInsert<T>(arr: T[], index: number, value: T): void {
  const clamped = Math.max(0, Math.min(index, arr.length));
  arr.splice(clamped, 0, value);
}

export function arrayPopAt<T>(arr: T[], index: number): T | undefined {
  if (index < 0 || index >= arr.length) return undefined;
  const removed = arr.splice(index, 1);
  return removed[0];
}

export function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item));
}
