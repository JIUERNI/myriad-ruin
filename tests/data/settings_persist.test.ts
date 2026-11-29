import { describe, expect, it } from 'vitest';
import { loadSettings, saveSettings } from '../../src/platform/settings';
import { setLocale } from '../../src/i18n';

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

describe('设置持久化', () => {
  it('音量与「教程不再提示」能写入并读回', () => {
    const storage = new MemoryStorage();
    const g = globalThis as unknown as { window?: unknown };
    const prevWindow = g.window;
    g.window = { localStorage: storage };
    try {
      setLocale('zh_CN');
      saveSettings({
        locale: 'zh_CN',
        musicVolume: 0.3,
        sfxVolume: 0.65,
        tutorialDismissed: true,
      });
      const raw = storage.getItem('myriad_ruin.settings.v1');
      expect(raw).not.toBeNull();
      const parsed = JSON.parse(raw!);
      expect(parsed.musicVolume).toBeCloseTo(0.3);
      expect(parsed.sfxVolume).toBeCloseTo(0.65);
      expect(parsed.tutorialDismissed).toBe(true);

      const loaded = loadSettings();
      expect(loaded.musicVolume).toBeCloseTo(0.3);
      expect(loaded.sfxVolume).toBeCloseTo(0.65);
      expect(loaded.tutorialDismissed).toBe(true);
    } finally {
      if (prevWindow === undefined) delete g.window;
      else g.window = prevWindow;
    }
  });
});
