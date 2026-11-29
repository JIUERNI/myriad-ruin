import { describe, expect, it } from 'vitest';
import { DATA_FILE_ENTRIES, gameData } from '../../src/data';
import { getLocale, setLocale, t } from '../../src/i18n';
import { clearSavedRun, hasSavedRun, loadRun, saveRun } from '../../src/platform/save';

class MemoryStorage implements Storage {
  private readonly store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}

describe('data schemas and gameData', () => {
  it('validates all 23 raw JSON files against their dedicated Zod schemas', () => {
    const entries = Object.entries(DATA_FILE_ENTRIES);
    expect(entries).toHaveLength(23);
    for (const [fileKey, entry] of entries) {
      const parsed = entry.schema.safeParse(entry.raw);
      expect(parsed.success, `${fileKey} failed Zod validation`).toBe(true);
    }
  });

  it('builds typed gameData and O(1) lookup indexes', () => {
    expect(gameData.manifest.pack_id).toBe('core.cards.mvp');
    expect(gameData.rules.action_budget_per_month).toBe(3);
    expect(gameData.cardsById.get('card.dark.shadow')?.metadata.display_name).toBe('影');
    expect(gameData.cardsById.get('card.person.yiti.tie_shou')?.type).toBe('person');
    expect(gameData.targetsById.get('target.slot.tavern.listen')?.owner_id).toBe('node.tavern');
    expect(gameData.events).toHaveLength(59);
    expect(gameData.endings).toHaveLength(5);
    expect(gameData.lineages).toHaveLength(4);
    expect(gameData.ranks).toHaveLength(12);
    expect(gameData.branches).toHaveLength(33);
    expect(gameData.factionDecksById.get('yiti')?.initial_entries).toHaveLength(10);
    expect(gameData.firstRunTutorial.steps).toHaveLength(27);
  });
});

describe('i18n translation helper', () => {
  it('translates zh_CN and en keys with printf formatting and fallback', () => {
    setLocale('zh_CN');
    expect(getLocale()).toBe('zh_CN');
    expect(t('繁生千相')).toBe('繁生千相');
    expect(t('第 %d 月', 4)).toBe('第 4 月');

    setLocale('en');
    expect(getLocale()).toBe('en');
    expect(t('繁生千相')).toBe('Myriad Ruin');
    expect(t('第 %d 月', 4)).toBe('Month 4');
    expect(t('地点详情 · %s', 'Tavern')).toBe('Location Details · Tavern');
    expect(t('__nonexistent_key__')).toBe('__nonexistent_key__');

    setLocale('zh_CN');
  });
});

describe('platform save/load', () => {
  it('persists and restores 64-bit PCG32 state as exact decimal strings without float64 precision loss', () => {
    const storage = new MemoryStorage();
    const hugeState = 18446744073709551615n;
    const hugeInc = 1442695040888963407n;

    const saved = saveRun(
      {
        lineage_id: 'lineage.fallen',
        faction_id: 'yiti',
        month: 4,
        phase: 'placement',
        root_seed: 20261114n,
        run_state: {
          month: 4,
          rng_streams: {
            action_deck: {
              seed: 20261114n,
              state: hugeState,
              inc: hugeInc,
              draw_count: 17,
            },
          },
        },
      },
      storage,
    );

    expect(saved.root_seed).toBe('20261114');
    expect(saved.rng_streams?.['action_deck']?.state).toBe('18446744073709551615');
    expect(saved.rng_streams?.['action_deck']?.inc).toBe('1442695040888963407');
    expect(hasSavedRun(storage)).toBe(true);

    const loaded = loadRun(storage);
    expect(loaded).not.toBeNull();
    expect(loaded?.rng_streams?.['action_deck']?.state).toBe('18446744073709551615');
    expect(loaded?.rng_streams?.['action_deck']?.inc).toBe('1442695040888963407');

    clearSavedRun(storage);
    expect(hasSavedRun(storage)).toBe(false);
  });
});
