import zhTable from './zh.json';
import enTable from './en.json';
import dataEnTable from './data_en.json';

export type Locale = 'zh_CN' | 'en';

const zhDict: Readonly<Record<string, string>> = zhTable;
const enDict: Readonly<Record<string, string>> = enTable;
const dataEnDict: Readonly<Record<string, string>> = dataEnTable;

let currentLocale: Locale = 'zh_CN';

export function normalizeLocale(input: string | null | undefined): Locale {
  if (!input) {
    return 'zh_CN';
  }
  const lower = input.toLowerCase();
  if (lower === 'en' || lower.startsWith('en_') || lower.startsWith('en-')) {
    return 'en';
  }
  return 'zh_CN';
}

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(locale: Locale | 'zh'): Locale {
  currentLocale = normalizeLocale(locale);
  return currentLocale;
}

/**
 * 数据层文案（事件/人物/物品/教程等）的英文覆盖：
 * 以中文原文为 key，查 data_en.json；查不到就回落中文。
 */
export function td(text: string): string {
  if (currentLocale !== 'en' || text.length === 0) return text;
  return dataEnDict[text] ?? text;
}

export function hasTranslationKey(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(zhDict, key) || Object.prototype.hasOwnProperty.call(enDict, key);
}

function formatPrintf(template: string, args: readonly unknown[]): string {
  if (args.length === 0) {
    return template;
  }
  let idx = 0;
  return template.replace(/%([sdf])/g, (match, spec: string) => {
    if (idx >= args.length) {
      return match;
    }
    const arg = args[idx++];
    if (spec === 'd') {
      return String(Math.trunc(Number(arg)));
    }
    return String(arg ?? '');
  });
}

/**
 * Translates a source string key according to the active locale.
 * Falls back to zh_CN and then the raw key, matching Godot LocalizationService.
 */
export function t(key: string, ...args: unknown[]): string {
  const dict = currentLocale === 'en' ? enDict : zhDict;
  const raw = dict[key] ?? zhDict[key] ?? key;
  return formatPrintf(raw, args);
}
