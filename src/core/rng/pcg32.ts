// Source: Godot RandomNumberGenerator / RandomPCG (PCG32 with 64-bit BigInt state)

const MASK_64 = 0xffffffffffffffffn;
const MASK_32 = 0xffffffffn;
const PCG_MULT = 6364136223846793005n;
const DEFAULT_INC = 1442695040888963407n;

export class GodotPcg32 {
  state = 0n;
  inc: bigint = ((DEFAULT_INC << 1n) | 1n) & MASK_64;

  constructor(seed?: number | bigint) {
    if (seed !== undefined) {
      this.setSeed(seed);
    }
  }

  setSeed(seed: number | bigint): void {
    const initState = BigInt.asUintN(64, BigInt(typeof seed === "number" ? Math.trunc(seed) : seed));
    this.state = 0n;
    this.inc = ((DEFAULT_INC << 1n) | 1n) & MASK_64;
    this.nextU32();
    this.state = (this.state + initState) & MASK_64;
    this.nextU32();
  }

  /**
   * Restores state from serialized string or bigint (uint64).
   * Note: JSON snapshots serialize 64-bit state as decimal strings to avoid JS Number precision loss.
   */
  setState(state: string | number | bigint): void {
    const parsed = typeof state === "number" ? BigInt(Math.trunc(state)) : BigInt(state);
    this.state = BigInt.asUintN(64, parsed);
  }

  getStateString(): string {
    return this.state.toString();
  }

  nextU32(): number {
    const oldstate = this.state;
    this.state = (oldstate * PCG_MULT + this.inc) & MASK_64;
    const xorshifted = Number((((oldstate >> 18n) ^ oldstate) >> 27n) & MASK_32) >>> 0;
    const rot = Number((oldstate >> 59n) & 31n);
    return ((xorshifted >>> rot) | (xorshifted << (-rot & 31))) >>> 0;
  }

  nextBoundedU32(bound: number): number {
    const b = bound >>> 0;
    if (b === 0) return this.nextU32();
    const threshold = (0x100000000 - b) % b;
    while (true) {
      const r = this.nextU32();
      if (r >= threshold) {
        return r % b;
      }
    }
  }

  randf(): number {
    // Standard 32-bit PCG uniform float in [0, 1)
    return this.nextU32() / 4294967296.0;
  }

  randiRange(from: number, to: number): number {
    const a = Math.trunc(from);
    const b = Math.trunc(to);
    if (a === b) return a;
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const span = hi - lo + 1;
    return lo + this.nextBoundedU32(span);
  }
}
