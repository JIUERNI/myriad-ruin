/**
 * Deterministic PRNG + Offscreen Canvas Art Cache (DPR-aware, file:// safe).
 * Same seed + dimensions + dpr always produces identical pixels.
 */

export type SeedInput = number | string;

/** Convert arbitrary string/number seed into a stable 32-bit unsigned integer. */
export function hashSeed(seed: SeedInput): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (seed >>> 0) || 0x9e3779b9;
  }
  const str = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 0x9e3779b9;
}

/** Mulberry32 deterministic PRNG returning floats in [0, 1). */
export function mulberry32(seed: SeedInput): () => number {
  let a = hashSeed(seed);
  return function next(): number {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getSafeDpr(maxDpr = 2): number {
  if (typeof window === 'undefined') return 1;
  return Math.min(Math.max(window.devicePixelRatio || 1, 1), maxDpr);
}

export type CanvasDrawer = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
) => void;

const MAX_CACHE_ENTRIES = 96;
const artCache = new Map<string, HTMLCanvasElement>();

function createOffscreenCanvas(pixelW: number, pixelH: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(pixelW));
  canvas.height = Math.max(1, Math.round(pixelH));
  return canvas;
}

/**
 * Retrieve or render an offscreen canvas keyed by cacheKey + geometry + dpr.
 * Maintains LRU order to bound memory usage across long sessions.
 */
export function getCachedArtCanvas(
  cacheKey: string,
  width: number,
  height: number,
  dpr: number,
  draw: CanvasDrawer,
): HTMLCanvasElement {
  const safeDpr = Math.max(1, Math.round(dpr * 100) / 100);
  const fullKey = `${cacheKey}|${Math.round(width)}x${Math.round(height)}@${safeDpr}`;
  const existing = artCache.get(fullKey);
  if (existing) {
    // Refresh LRU position
    artCache.delete(fullKey);
    artCache.set(fullKey, existing);
    return existing;
  }

  const offscreen = createOffscreenCanvas(width * safeDpr, height * safeDpr);
  const ctx = offscreen.getContext('2d');
  if (ctx) {
    ctx.save();
    ctx.scale(safeDpr, safeDpr);
    draw(ctx, width, height);
    ctx.restore();
  }

  if (artCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = artCache.keys().next().value;
    if (oldestKey !== undefined) {
      artCache.delete(oldestKey);
    }
  }
  artCache.set(fullKey, offscreen);
  return offscreen;
}

/** Clear all cached procedural canvases (useful for tests or memory pressure). */
export function clearArtCache(): void {
  artCache.clear();
}

/** Blit a cached offscreen procedural artwork onto a visible canvas at matching DPR. */
export function renderCachedToCanvas(
  target: HTMLCanvasElement,
  cacheKey: string,
  logicalWidth: number,
  logicalHeight: number,
  draw: CanvasDrawer,
  dpr = getSafeDpr(),
): void {
  const pixelW = Math.max(1, Math.round(logicalWidth * dpr));
  const pixelH = Math.max(1, Math.round(logicalHeight * dpr));
  if (target.width !== pixelW || target.height !== pixelH) {
    target.width = pixelW;
    target.height = pixelH;
  }
  const offscreen = getCachedArtCanvas(cacheKey, logicalWidth, logicalHeight, dpr, draw);
  const ctx = target.getContext('2d');
  if (!ctx) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pixelW, pixelH);
  ctx.drawImage(offscreen, 0, 0, pixelW, pixelH);
  ctx.restore();
}
