// Source: Web memory adapter for Myriad_Ruin/src/cards/content/content_source.gd

import { deepClone, isPlainObject } from "../gdcompat";
import { ContentIssue } from "./content_issue";
import { ContentSource, ContentSourceResult } from "./content_source";

function normalizeContentKey(path: string): string {
  let normalized = path.trim().replace(/\\/g, "/");
  normalized = normalized.replace(/^res:\/\//, "");
  normalized = normalized.replace(/^\.\//, "");
  normalized = normalized.replace(/^\/+/, "");
  return normalized;
}

function getBaseDir(path: string): string {
  const idx = path.lastIndexOf("/");
  if (idx < 0) return "";
  return path.slice(0, idx);
}

/**
 * Pure TypeScript ContentSource backed by an in-memory map of JSON objects
 * or serialized JSON strings, without any filesystem or DOM dependencies.
 */
export class MemoryContentSource extends ContentSource {
  private _entries: Map<string, unknown> = new Map();

  constructor(files: Record<string, unknown>) {
    super();
    for (const [key, value] of Object.entries(files)) {
      const normalized = normalizeContentKey(key);
      this._entries.set(key, value);
      this._entries.set(normalized, value);
      // Also index stripped "assets/data/cards/" suffix so callers can pass either
      // "res://assets/data/cards/manifest.json" or "manifest.json".
      const cardsMarker = "assets/data/cards/";
      const markerIdx = normalized.indexOf(cardsMarker);
      if (markerIdx >= 0) {
        const subKey = normalized.slice(markerIdx + cardsMarker.length);
        if (subKey.length > 0 && !this._entries.has(subKey)) {
          this._entries.set(subKey, value);
        }
      }
    }
  }

  override getSourceFormat(): string {
    return "json";
  }

  override readManifest(path: string): ContentSourceResult {
    return this._readEntry(path);
  }

  override readDocument(path: string): ContentSourceResult {
    return this._readEntry(path);
  }

  override resolvePath(manifestPath: string, relativePath: string): string {
    const cleanRel = relativePath.trim().replace(/\\/g, "/");
    if (cleanRel.startsWith("res://") || cleanRel.startsWith("/")) {
      return cleanRel;
    }
    const baseDir = getBaseDir(manifestPath.replace(/\\/g, "/"));
    const strippedRel = cleanRel.replace(/^\.\//, "");
    if (baseDir.length === 0) {
      return strippedRel;
    }
    return `${baseDir}/${strippedRel}`;
  }

  private _readEntry(path: string): ContentSourceResult {
    const lookupKeys = [path, normalizeContentKey(path)];
    const norm = normalizeContentKey(path);
    const cardsMarker = "assets/data/cards/";
    const markerIdx = norm.indexOf(cardsMarker);
    if (markerIdx >= 0) {
      lookupKeys.push(norm.slice(markerIdx + cardsMarker.length));
    }

    let found: unknown = undefined;
    let hasKey = false;
    for (const key of lookupKeys) {
      if (this._entries.has(key)) {
        found = this._entries.get(key);
        hasKey = true;
        break;
      }
    }

    if (!hasKey) {
      return ContentSourceResult.failure(
        ContentIssue.create(
          ContentIssue.CODE_FILE_NOT_FOUND,
          ContentIssue.SEVERITY_ERROR,
          path,
          "",
          "",
          "",
          `Content file does not exist: ${path}`,
        ),
      );
    }

    if (typeof found === "string") {
      try {
        const parsed: unknown = JSON.parse(found);
        if (!isPlainObject(parsed)) {
          return ContentSourceResult.failure(
            ContentIssue.create(
              ContentIssue.CODE_INVALID_DOCUMENT,
              ContentIssue.SEVERITY_ERROR,
              path,
              "",
              "",
              "",
              `Content file root must be a JSON object: ${path}`,
            ),
          );
        }
        return ContentSourceResult.success(parsed);
      } catch (err) {
        return ContentSourceResult.failure(
          ContentIssue.create(
            ContentIssue.CODE_PARSE_ERROR,
            ContentIssue.SEVERITY_ERROR,
            path,
            "",
            "",
            "",
            `Failed to parse JSON in ${path}: ${err instanceof Error ? err.message : String(err)}`,
          ),
        );
      }
    }

    if (!isPlainObject(found)) {
      return ContentSourceResult.failure(
        ContentIssue.create(
          ContentIssue.CODE_INVALID_DOCUMENT,
          ContentIssue.SEVERITY_ERROR,
          path,
          "",
          "",
          "",
          `Content file root must be a JSON object: ${path}`,
        ),
      );
    }

    return ContentSourceResult.success(deepClone(found));
  }
}
