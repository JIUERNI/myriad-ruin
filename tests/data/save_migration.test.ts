import { describe, expect, it } from 'vitest';
import {
  clearSaveSlot,
  listSaveSlots,
  loadRun,
  loadRunFromSlot,
  saveRun,
  saveRunToSlot,
} from '../../src/platform/save';

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length(): number {
    return this.data.size;
  }
  clear(): void {
    this.data.clear();
  }
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
}

const STORAGE_KEY = 'myriad_ruin.save.v1';

describe('存档 v1 → v2 迁移', () => {
  it('新写存档一律 v2', () => {
    const storage = new MemoryStorage();
    const env = saveRun(
      {
        lineage_id: 'lineage.fallen',
        faction_id: 'yiti',
        month: 3,
        phase: 'placement',
        root_seed: 42,
        run_state: {},
      },
      storage,
    );
    expect(env.version).toBe(2);
    const loaded = loadRun(storage);
    expect(loaded?.version).toBe(2);
  });

  it('能读旧 v1 存档，并把版本号升到 v2', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        saved_at: '2026-11-29T00:00:00.000Z',
        lineage_id: 'lineage.fallen',
        faction_id: 'yiti',
        month: 4,
        phase: 'placement',
        root_seed: '42',
        run_state: { month: 4 },
      }),
    );
    const loaded = loadRun(storage);
    expect(loaded).not.toBeNull();
    expect(loaded?.version).toBe(2);
    expect(loaded?.month).toBe(4);
    expect(loaded?.run_state).toEqual({ month: 4 });
  });
});

describe('三槽存读档', () => {
  it('槽 1 写入后可读回，槽 2/3 仍为空，清空后归零', () => {
    const storage = new MemoryStorage();
    saveRunToSlot(
      1,
      {
        lineage_id: 'lineage.fallen',
        faction_id: 'yiti',
        month: 6,
        phase: 'placement',
        root_seed: 99,
        run_state: { month: 6 },
      },
      storage,
    );
    expect(loadRunFromSlot(1, storage)?.month).toBe(6);
    expect(loadRunFromSlot(2, storage)).toBeNull();

    const slots = listSaveSlots(storage);
    expect(slots[0]?.slot).toBe(1);
    expect(slots[1]).toBeNull();
    expect(slots[2]).toBeNull();

    clearSaveSlot(1, storage);
    expect(listSaveSlots(storage)[0]).toBeNull();
  });
});
