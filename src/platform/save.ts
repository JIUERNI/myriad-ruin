import { z } from 'zod';

const SAVE_STORAGE_KEY = 'myriad_ruin.save.v1';
/** 三个手动存档槽（与自动存档分开存，避免互相覆盖） */
const SLOT_STORAGE_KEYS = [
  'myriad_ruin.save.slot.1',
  'myriad_ruin.save.slot.2',
  'myriad_ruin.save.slot.3',
] as const;
export const SAVE_SLOT_COUNT = SLOT_STORAGE_KEYS.length;
export type SaveSlotIndex = 1 | 2 | 3;
const SAVE_SCHEMA_VERSION = 2;
/** 旧版（人物只有单一 quest_stage）存档仍可读，读入后升级为 v2 */
const LEGACY_SAVE_VERSIONS = [1] as const;

/**
 * 64-bit unsigned decimal string pattern so PCG32 state/inc/seed never suffer IEEE-754 float64 truncation.
 */
export const DecimalUint64Schema = z
  .string()
  .regex(/^\d+$/, 'Expected non-negative decimal integer string for 64-bit state');

export const SerializedRngStreamSchema = z.object({
  seed: DecimalUint64Schema,
  state: DecimalUint64Schema,
  inc: DecimalUint64Schema.optional(),
  draw_count: z.number().int().nonnegative(),
});
export type SerializedRngStream = z.infer<typeof SerializedRngStreamSchema>;

export const SaveSlotEnvelopeSchema = z.object({
  version: z.union([z.literal(SAVE_SCHEMA_VERSION), z.literal(LEGACY_SAVE_VERSIONS[0])]),
  saved_at: z.string(),
  lineage_id: z.string(),
  faction_id: z.string(),
  month: z.number().int().positive(),
  phase: z.string(),
  root_seed: DecimalUint64Schema,
  rng_streams: z.record(z.string(), SerializedRngStreamSchema).optional(),
  run_state: z.record(z.string(), z.unknown()),
});
export type SaveSlotEnvelope = z.infer<typeof SaveSlotEnvelopeSchema>;

export interface SaveInput {
  lineage_id: string;
  faction_id: string;
  month: number;
  phase: string;
  root_seed: bigint | number | string;
  run_state: Record<string, unknown>;
}

/**
 * Converts bigint / number / decimal-string 64-bit RNG fields to decimal strings recursively.
 */
export function stringifyBigInt64Fields(value: unknown): unknown {
  if (typeof value === 'bigint') {
    if (value < 0n) {
      throw new RangeError(`Expected unsigned 64-bit bigint, got ${value.toString()}`);
    }
    return value.toString(10);
  }
  if (Array.isArray(value)) {
    return value.map((item) => stringifyBigInt64Fields(item));
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if ((k === 'state' || k === 'inc' || k === 'seed' || k === 'root_seed') && typeof v === 'number') {
        out[k] = Math.trunc(v).toString(10);
      } else {
        out[k] = stringifyBigInt64Fields(v);
      }
    }
    return out;
  }
  return value;
}

function toDecimalString(v: bigint | number | string): string {
  if (typeof v === 'bigint') {
    if (v < 0n) {
      throw new RangeError(`Expected unsigned 64-bit bigint, got ${v.toString()}`);
    }
    return v.toString(10);
  }
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || v < 0) {
      throw new RangeError(`Expected finite non-negative seed number, got ${v}`);
    }
    return Math.trunc(v).toString(10);
  }
  return DecimalUint64Schema.parse(v);
}

function extractRngStreams(
  runState: Record<string, unknown>,
): Record<string, SerializedRngStream> | undefined {
  const rawStreams = runState['rng_streams'];
  if (!rawStreams || typeof rawStreams !== 'object' || Array.isArray(rawStreams)) {
    return undefined;
  }
  const normalized: Record<string, SerializedRngStream> = {};
  for (const [streamId, entry] of Object.entries(rawStreams)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      continue;
    }
    const obj = entry as Record<string, unknown>;
    const seedVal = obj['seed'];
    const stateVal = obj['state'];
    const incVal = obj['inc'];
    const drawCount = typeof obj['draw_count'] === 'number' ? Math.trunc(obj['draw_count']) : 0;
    if (
      (typeof seedVal === 'bigint' || typeof seedVal === 'number' || typeof seedVal === 'string') &&
      (typeof stateVal === 'bigint' || typeof stateVal === 'number' || typeof stateVal === 'string')
    ) {
      normalized[streamId] = {
        seed: toDecimalString(seedVal),
        state: toDecimalString(stateVal),
        ...(incVal !== undefined &&
        (typeof incVal === 'bigint' || typeof incVal === 'number' || typeof incVal === 'string')
          ? { inc: toDecimalString(incVal) }
          : {}),
        draw_count: Math.max(0, drawCount),
      };
    }
  }
  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

let memoryFallbackPayload: string | null = null;

function resolveStorage(explicit?: Storage): Storage | null {
  if (explicit !== undefined) {
    return explicit;
  }
  try {
    if (typeof window === 'undefined') {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

export function saveRun(input: SaveInput, storage?: Storage): SaveSlotEnvelope {
  const normalizedState = stringifyBigInt64Fields(input.run_state) as Record<string, unknown>;
  const envelope: SaveSlotEnvelope = {
    version: SAVE_SCHEMA_VERSION,
    saved_at: new Date().toISOString(),
    lineage_id: input.lineage_id,
    faction_id: input.faction_id,
    month: input.month,
    phase: input.phase,
    root_seed: toDecimalString(input.root_seed),
    rng_streams: extractRngStreams(normalizedState),
    run_state: normalizedState,
  };
  const validated = SaveSlotEnvelopeSchema.parse(envelope);
  const serialized = JSON.stringify(validated);
  const target = resolveStorage(storage);
  if (target !== null) {
    try {
      target.setItem(SAVE_STORAGE_KEY, serialized);
    } catch {
      memoryFallbackPayload = serialized;
    }
  } else {
    memoryFallbackPayload = serialized;
  }
  return validated;
}

export function loadRun(storage?: Storage): SaveSlotEnvelope | null {
  try {
    const target = resolveStorage(storage);
    let raw: string | null = null;
    if (target !== null) {
      try {
        raw = target.getItem(SAVE_STORAGE_KEY);
      } catch {
        raw = memoryFallbackPayload;
      }
    } else {
      raw = memoryFallbackPayload;
    }
    if (!raw) {
      return null;
    }
    const parsedJson: unknown = JSON.parse(raw);
    const result = SaveSlotEnvelopeSchema.safeParse(parsedJson);
    if (!result.success) {
      return null;
    }
    // v1 → v2：人物支线从「单一 quest_stage」升级为「每条路各自进度」。
    // 具体字段迁移在 PersonState.fromDictionary / migrateLegacyProgress 里完成，
    // 这里只负责把版本号升上去，避免旧档被当成当前版本反复迁移。
    if (result.data.version === LEGACY_SAVE_VERSIONS[0]) {
      return { ...result.data, version: SAVE_SCHEMA_VERSION };
    }
    return result.data;
  } catch {
    return null;
  }
}

export function hasSavedRun(storage?: Storage): boolean {
  return loadRun(storage) !== null;
}

export function clearSavedRun(storage?: Storage): void {
  memoryFallbackPayload = null;
  const target = resolveStorage(storage);
  if (target !== null) {
    try {
      target.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // Ignore storage access errors under strict file:// policies.
    }
  }
}

/** 三个手动槽的摘要（没有存档的槽为 null） */
export interface SaveSlotSummary {
  slot: SaveSlotIndex;
  saved_at: string;
  month: number;
  lineage_id: string;
  faction_id: string;
}

export function saveRunToSlot(
  slot: SaveSlotIndex,
  input: SaveInput,
  storage?: Storage,
): SaveSlotEnvelope {
  const envelope: SaveSlotEnvelope = {
    version: SAVE_SCHEMA_VERSION,
    saved_at: new Date().toISOString(),
    lineage_id: input.lineage_id,
    faction_id: input.faction_id,
    month: input.month,
    phase: input.phase,
    root_seed: toDecimalString(input.root_seed),
    rng_streams: extractRngStreams(
      stringifyBigInt64Fields(input.run_state) as Record<string, unknown>,
    ),
    run_state: stringifyBigInt64Fields(input.run_state) as Record<string, unknown>,
  };
  const validated = SaveSlotEnvelopeSchema.parse(envelope);
  const target = resolveStorage(storage);
  if (target !== null) {
    try {
      const slotKey = SLOT_STORAGE_KEYS[slot - 1];
      if (slotKey) target.setItem(slotKey, JSON.stringify(validated));
    } catch {
      // 存储不可用时静默失败，UI 会提示
    }
  }
  return validated;
}

export function loadRunFromSlot(slot: SaveSlotIndex, storage?: Storage): SaveSlotEnvelope | null {
  try {
    const target = resolveStorage(storage);
    if (target === null) return null;
    const slotKey = SLOT_STORAGE_KEYS[slot - 1];
    if (!slotKey) return null;
    const raw = target.getItem(slotKey);
    if (!raw) return null;
    const parsed = SaveSlotEnvelopeSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    if (parsed.data.version === LEGACY_SAVE_VERSIONS[0]) {
      return { ...parsed.data, version: SAVE_SCHEMA_VERSION };
    }
    return parsed.data;
  } catch {
    return null;
  }
}

export function listSaveSlots(storage?: Storage): Array<SaveSlotSummary | null> {
  return SLOT_STORAGE_KEYS.map((_, i) => {
    const env = loadRunFromSlot((i + 1) as SaveSlotIndex, storage);
    if (!env) return null;
    return {
      slot: (i + 1) as SaveSlotIndex,
      saved_at: env.saved_at,
      month: env.month,
      lineage_id: env.lineage_id,
      faction_id: env.faction_id,
    };
  });
}

export function clearSaveSlot(slot: SaveSlotIndex, storage?: Storage): void {
  const target = resolveStorage(storage);
  if (target === null) return;
  try {
    const slotKey = SLOT_STORAGE_KEYS[slot - 1];
    if (slotKey) target.removeItem(slotKey);
  } catch {
    // ignore
  }
}
