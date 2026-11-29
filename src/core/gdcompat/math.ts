// Source: GDScript built-in math & rounding semantics

export function floori(value: number): number {
  return Math.floor(value);
}

export function ceili(value: number): number {
  return Math.ceil(value);
}

/**
 * Godot `round()` / `roundi()`: half away from zero (`round(-2.5) === -3`).
 */
export function gdRound(value: number): number {
  if (value === 0) return 0;
  return Math.sign(value) * Math.round(Math.abs(value));
}

export function roundi(value: number): number {
  return Math.trunc(gdRound(value));
}

export function mini(a: number, b: number): number {
  return Math.min(Math.trunc(a), Math.trunc(b));
}

export function maxi(a: number, b: number): number {
  return Math.max(Math.trunc(a), Math.trunc(b));
}

export function minf(a: number, b: number): number {
  return Math.min(a, b);
}

export function maxf(a: number, b: number): number {
  return Math.max(a, b);
}

export function clampi(value: number, min: number, max: number): number {
  const v = Math.trunc(value);
  const lo = Math.trunc(min);
  const hi = Math.trunc(max);
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

export function clampf(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * Godot integer division truncates toward zero.
 */
export function idiv(a: number, b: number): number {
  return Math.trunc(Math.trunc(a) / Math.trunc(b));
}

export function isEqualApprox(a: number, b: number, epsilon = 1e-5): boolean {
  if (a === b) return true;
  let tolerance = epsilon * Math.abs(a);
  if (tolerance < epsilon) tolerance = epsilon;
  return Math.abs(a - b) < tolerance;
}

export function toInt(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.trunc(value);
  }
  if (typeof value === "boolean") {
    return value ? 1 : 0;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.length === 0) return fallback;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback;
  }
  return fallback;
}

export function toFloat(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "boolean") {
    return value ? 1 : 0;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.length === 0) return fallback;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}
