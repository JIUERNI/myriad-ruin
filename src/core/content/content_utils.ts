// Source: Myriad_Ruin/src/cards/content/content_utils.gd

import { deepClone, isPlainObject } from "../gdcompat";
import { CardType, ResolutionTiming, TargetKind } from "./card_context_enum";

export class ContentUtils {
  static toInt(value: unknown, defaultValue: number): number {
    if (typeof value === "number" && Number.isFinite(value)) {
      return Math.trunc(value);
    }
    return defaultValue;
  }

  static toBool(value: unknown, defaultValue: boolean): boolean {
    if (typeof value === "boolean") {
      return value;
    }
    return defaultValue;
  }

  static toStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return value.map((item) => String(item));
  }

  static toDictionary(value: unknown): Record<string, unknown> {
    if (isPlainObject(value)) {
      return deepClone(value);
    }
    return {};
  }

  static toDictionaryArray(value: unknown): Record<string, unknown>[] {
    if (!Array.isArray(value)) return [];
    const result: Record<string, unknown>[] = [];
    for (const item of value) {
      if (isPlainObject(item)) {
        result.push(deepClone(item));
      }
    }
    return result;
  }

  static cardTypeFromString(value: string): number {
    switch (value) {
      case "action":
        return CardType.ACTION;
      case "person":
        return CardType.PERSON;
      case "dark":
        return CardType.DARK;
      case "faction_face_up":
        return CardType.FACTION_FACE_UP;
      case "contact":
        return CardType.CONTACT;
      case "empty":
        return CardType.EMPTY;
      case "item":
        return CardType.ITEM;
      default:
        return -1;
    }
  }

  static cardTypeToString(value: number): string {
    switch (value) {
      case CardType.ACTION:
        return "action";
      case CardType.PERSON:
        return "person";
      case CardType.DARK:
        return "dark";
      case CardType.FACTION_FACE_UP:
        return "faction_face_up";
      case CardType.CONTACT:
        return "contact";
      case CardType.EMPTY:
        return "empty";
      case CardType.ITEM:
        return "item";
      default:
        return "";
    }
  }

  static isCardType(value: string): boolean {
    return ContentUtils.cardTypeFromString(value) >= 0;
  }

  static targetKindFromString(value: string): number {
    switch (value) {
      case "slot":
        return TargetKind.SLOT;
      case "faction_intel":
        return TargetKind.FACTION_INTEL;
      case "faction_personnel":
        return TargetKind.FACTION_PERSONNEL;
      case "faction_deck":
        return TargetKind.FACTION_DECK;
      case "deck":
        return TargetKind.DECK;
      default:
        return -1;
    }
  }

  static targetKindToString(value: number): string {
    switch (value) {
      case TargetKind.SLOT:
        return "slot";
      case TargetKind.FACTION_INTEL:
        return "faction_intel";
      case TargetKind.FACTION_PERSONNEL:
        return "faction_personnel";
      case TargetKind.FACTION_DECK:
        return "faction_deck";
      case TargetKind.DECK:
        return "deck";
      default:
        return "";
    }
  }

  static isTargetKind(value: string): boolean {
    return ContentUtils.targetKindFromString(value) >= 0;
  }

  static resolutionTimingFromString(value: string): number {
    switch (value) {
      case "on_commit":
        return ResolutionTiming.ON_COMMIT;
      case "on_resolve":
        return ResolutionTiming.ON_RESOLVE;
      case "on_draw":
        return ResolutionTiming.ON_DRAW;
      case "delayed":
        return ResolutionTiming.DELAYED;
      case "none":
        return ResolutionTiming.NONE;
      default:
        return -1;
    }
  }

  static resolutionTimingToString(value: number): string {
    switch (value) {
      case ResolutionTiming.ON_COMMIT:
        return "on_commit";
      case ResolutionTiming.ON_RESOLVE:
        return "on_resolve";
      case ResolutionTiming.ON_DRAW:
        return "on_draw";
      case ResolutionTiming.DELAYED:
        return "delayed";
      case ResolutionTiming.NONE:
        return "none";
      default:
        return "";
    }
  }

  static isResolutionTiming(value: string): boolean {
    return ContentUtils.resolutionTimingFromString(value) >= 0;
  }

  static isInteger(value: unknown): boolean {
    return typeof value === "number" && Number.isFinite(value) && value === Math.floor(value);
  }
}
