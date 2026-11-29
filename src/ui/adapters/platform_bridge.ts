import type { CommandResult, GameSession } from '../../core';
import { getLocale, type Locale } from '../../i18n';
import {
  SaveSlotEnvelopeSchema,
  clearSavedRun,
  hasSavedRun,
  loadRun,
  saveRun,
  type SaveSlotEnvelope,
} from '../../platform/save';
import { loadSettings, saveSettings, toggleLocaleSetting } from '../../platform/settings';

export interface SaveLoadBridgeResult {
  ok: boolean;
  envelope?: SaveSlotEnvelope;
  commandResult?: CommandResult;
  error?: string;
}

export function saveSessionToStorage(session: GameSession): SaveLoadBridgeResult {
  const payload = session.exportSavePayload();
  if (payload === null) {
    return { ok: false, error: 'NO_ACTIVE_RUN' };
  }
  try {
    const envelope = saveRun(payload);
    return { ok: true, envelope };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function restoreSessionFromStorage(session: GameSession): SaveLoadBridgeResult {
  const envelope = loadRun();
  if (envelope === null) {
    return { ok: false, error: 'NO_SAVED_RUN' };
  }
  const commandResult = session.restoreFromRunState(envelope.run_state);
  return {
    ok: commandResult.ok,
    envelope,
    commandResult,
    error: commandResult.ok ? undefined : commandResult.code,
  };
}

export function exportSessionSaveJson(session: GameSession): string | null {
  const saved = saveSessionToStorage(session);
  if (saved.ok && saved.envelope) {
    return JSON.stringify(saved.envelope, null, 2);
  }
  const existing = loadRun();
  return existing !== null ? JSON.stringify(existing, null, 2) : null;
}

export function importSessionSaveJson(
  session: GameSession,
  rawJson: string,
): SaveLoadBridgeResult {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    const validated = SaveSlotEnvelopeSchema.safeParse(parsed);
    if (validated.success) {
      const result = session.restoreFromRunState(validated.data.run_state);
      if (result.ok) {
        saveRun({
          lineage_id: validated.data.lineage_id,
          faction_id: validated.data.faction_id,
          month: validated.data.month,
          phase: validated.data.phase,
          root_seed: validated.data.root_seed,
          run_state: validated.data.run_state,
        });
      }
      return {
        ok: result.ok,
        envelope: validated.data,
        commandResult: result,
        error: result.ok ? undefined : result.code,
      };
    }
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      const rawState = parsed as Record<string, unknown>;
      const result = session.restoreFromRunState(rawState);
      if (result.ok) {
        const saved = saveSessionToStorage(session);
        return {
          ok: true,
          envelope: saved.envelope,
          commandResult: result,
        };
      }
      return { ok: false, commandResult: result, error: result.code };
    }
    return { ok: false, error: 'INVALID_SAVE_FORMAT' };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'INVALID_JSON' };
  }
}

export function hasStoredSave(): boolean {
  return hasSavedRun();
}

export function clearStoredSave(): void {
  clearSavedRun();
}

export function initAppLocaleSetting(): Locale {
  return loadSettings().locale;
}

export function toggleAppLocale(): Locale {
  return toggleLocaleSetting();
}

export function setAppLocale(locale: Locale): void {
  saveSettings({ locale });
}

export function getAppLocaleShort(): 'zh' | 'en' {
  return getLocale() === 'en' ? 'en' : 'zh';
}
