// Source: Myriad_Ruin/src/cards/runtime/rng_stream.gd (_derive_seed)

/**
 * 32-bit FNV-1a seed derivation matching GDScript `(value ^ byte) * 16777619 & 0x7fffffff`.
 * Uses Math.imul so low 32 bits match 64-bit integer multiplication in GDScript without float64 precision loss.
 */
export function deriveSeed(baseSeed: number, key: string): number {
  let value = 2166136261;
  const bytes = new TextEncoder().encode(`${Math.trunc(baseSeed)}:${key}`);
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i] ?? 0;
    value = Math.imul(value ^ b, 16777619) & 0x7fffffff;
  }
  return Math.max(value, 1);
}
