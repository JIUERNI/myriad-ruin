/**
 * 音频（2026-11-28 新增）：按《音频需求 v2.0》的编号播放。
 *
 * 编号：music M1–M8、sfx S01–S24。
 * 文件放 `public/audio/<编号>_<短名>.mp3`（构建后是 `dist/audio/…`），
 * **缺文件时静默**，不报错、不阻塞。
 *
 * 为什么在 platform 层：这里要碰 HTMLAudioElement 与 localStorage，
 * 按 AGENTS 的分层，core 不许碰 DOM。
 */

import { loadSettings, saveSettings } from './settings';

const AUDIO_DIR = './audio/';
const EXTS = ['.mp3', '.ogg', '.wav'];
const STORE_KEY = 'audio';

type AudioSettings = {
  bgm: number;
  sfx: number;
  muted: boolean;
};

const DEFAULTS: AudioSettings = { bgm: 0.5, sfx: 0.7, muted: false };

let settings: AudioSettings = { ...DEFAULTS };
let bgmEl: HTMLAudioElement | null = null;
let currentBgm = '';
let loaded = false;
const sfxPool: HTMLAudioElement[] = [];

function ensureLoaded(): void {
  if (loaded) return;
  loaded = true;
  const all = loadSettings() as unknown as Record<string, unknown>;
  const raw = all[STORE_KEY];
  if (raw && typeof raw === 'object') {
    const s = raw as Partial<AudioSettings>;
    settings = {
      bgm: typeof s.bgm === 'number' ? s.bgm : DEFAULTS.bgm,
      sfx: typeof s.sfx === 'number' ? s.sfx : DEFAULTS.sfx,
      muted: s.muted === true,
    };
  }
}

function persist(): void {
  const all = loadSettings() as unknown as Record<string, unknown>;
  all[STORE_KEY] = settings;
  saveSettings(all as never);
}

function tryUrl(id: string): string[] {
  return EXTS.map((ext) => `${AUDIO_DIR}${id}${ext}`);
}

/** 播放循环 BGM；同一编号重复调用不会重头再放。缺文件返回 false。 */
export function playBgm(id: string): boolean {
  if (typeof Audio === 'undefined' || typeof document === 'undefined') return false;
  ensureLoaded();
  if (id === currentBgm) return true;
  if (bgmEl) {
    bgmEl.pause();
    bgmEl = null;
  }
  currentBgm = id;
  const urls = tryUrl(id);
  const el = document.createElement('audio');
  el.loop = true;
  el.volume = settings.muted ? 0 : settings.bgm;
  el.preload = 'auto';
  let index = 0;
  const onError = (): void => {
    index += 1;
    if (index >= urls.length) {
      el.src = '';
      return;
    }
    el.src = urls[index] ?? '';
  };
  el.addEventListener('error', onError);
  el.src = urls[0] ?? '';
  el.play().catch(() => {
    /* file:// 下自动播放可能被拦，等用户第一次点击再补放 */
  });
  bgmEl = el;
  return true;
}

export function stopBgm(): void {
  currentBgm = '';
  if (bgmEl) {
    bgmEl.pause();
    bgmEl = null;
  }
}

/** 播一个音效；缺文件静默。 */
export function playSfx(id: string): boolean {
  if (typeof Audio === 'undefined' || typeof document === 'undefined') return false;
  ensureLoaded();
  if (settings.muted) return false;
  const el = sfxPool.find((v) => v.paused) ?? (() => {
    const created = document.createElement('audio');
    sfxPool.push(created);
    return created;
  })();
  el.volume = settings.sfx;
  let index = 0;
  const urls = tryUrl(id);
  const onError = (): void => {
    index += 1;
    if (index >= urls.length) {
      el.src = '';
      return;
    }
    el.src = urls[index] ?? '';
  };
  el.addEventListener('error', onError, { once: true });
  el.src = urls[0] ?? '';
  el.play().catch(() => {});
  return true;
}

export function setBgmVolume(value: number): void {
  ensureLoaded();
  settings.bgm = Math.min(1, Math.max(0, value));
  if (bgmEl) bgmEl.volume = settings.muted ? 0 : settings.bgm;
  persist();
}

export function setSfxVolume(value: number): void {
  ensureLoaded();
  settings.sfx = Math.min(1, Math.max(0, value));
  persist();
}

export function setMuted(muted: boolean): void {
  ensureLoaded();
  settings.muted = muted;
  if (bgmEl) bgmEl.volume = muted ? 0 : settings.bgm;
  persist();
}

export function getAudioSettings(): AudioSettings {
  ensureLoaded();
  return { ...settings };
}

/** 用户在页面上的第一次交互后再补放（部分浏览器 file:// 禁止自动播放）。 */
export function resumeBgmOnFirstGesture(): void {
  if (typeof document === 'undefined') return;
  const resume = (): void => {
    if (bgmEl) bgmEl.play().catch(() => {});
    document.removeEventListener('pointerdown', resume);
  };
  document.addEventListener('pointerdown', resume);
}

/** 势力页 → 各自的曲子。 */
export const FACTION_BGM: Record<string, string> = {
  yiti: 'M3_yiti',
  jiulv: 'M4_jiulv',
  data_sanctum: 'M5_sanctum',
  nantianmen: 'M6_nantianmen',
};

/** 页面 → 曲目。缺曲目就什么都不放。 */
export const PAGE_BGM: Record<string, string> = {
  MainMenu: 'M1_menu',
  LineageSelect: 'M1_menu',
  GameMap: 'M2_city',
  LocationDetail: 'M2_city',
  FactionDetail: 'M2_city',
  MonthEvent: 'M2_city',
  MonthReport: 'M2_city',
  DarkInsert: 'M7_stuffing_wait',
  ConfirmPanel: '',
};
