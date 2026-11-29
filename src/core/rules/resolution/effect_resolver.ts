// Source: Myriad_Ruin/src/cards/rules/resolution/effect_handler_registry.gd & effect_resolver.gd

import type { ContentDB } from "../../content/content_db";
import { deepClone } from "../../gdcompat";
import type { RunState } from "../../state/run_state";
import type { FactionDeckService } from "../faction/faction_deck_service";
import { EffectHandler } from "./effect_handler";

export class EffectHandlerRegistry {
  private _handlers: Map<string, EffectHandler> = new Map();

  register(effectType: string, handler: EffectHandler): void {
    if (effectType.length > 0 && handler !== null) {
      this._handlers.set(effectType, handler);
    }
  }

  resolve(effectType: string): EffectHandler | null {
    return this._handlers.get(effectType) ?? null;
  }
}

export class EffectResolver {
  private _contentDb: ContentDB | null;
  private _factionDeckService: FactionDeckService | null;
  private _registry: EffectHandlerRegistry = new EffectHandlerRegistry();

  constructor(
    contentDb: ContentDB | null = null,
    factionDeckService: FactionDeckService | null = null,
  ) {
    this._contentDb = contentDb;
    this._factionDeckService = factionDeckService;
    for (const effectType of [
      "money",
      "clue",
      "contact",
      "attribute",
      "sanity",
      "erosion",
      "dark_card",
      "exposure",
      "unlock",
      "faction_stance",
      "person",
      "faction_pollution",
      "hand_card_remove",
      "faction_power",
      "industry_raid",
      "location_close",
      "faction_intel",
      "faction_personnel",
    ]) {
      this._registry.register(effectType, new EffectHandler());
    }
  }

  getRegistry(): EffectHandlerRegistry {
    return this._registry;
  }

  resolve(
    effectRefs: string[],
    context: Record<string, unknown>,
    outcome: string,
  ): Record<string, unknown>[] {
    const results: Record<string, unknown>[] = [];
    if (this._contentDb === null) return results;
    const runState = (context.run_state as RunState | undefined) ?? null;
    const effectContext = deepClone(context);
    if (!("faction_deck_service" in effectContext) && this._factionDeckService !== null) {
      effectContext.faction_deck_service = this._factionDeckService;
    }
    for (const effectId of effectRefs) {
      const effect = this._contentDb.getEffect(String(effectId));
      if (Object.keys(effect).length === 0) continue;
      const when = String(effect.when ?? "always");
      if (when !== "always" && when !== outcome) continue;
      const handler = this._registry.resolve(String(effect.type ?? ""));
      let result: Record<string, unknown> = {
        effect_id: String(effectId),
        type: String(effect.type ?? ""),
        applied: false,
        reason: "unknown_handler",
      };
      if (handler !== null) {
        result = handler.apply(effect, effectContext);
      }
      results.push(result);
      if (runState !== null) {
        runState.recordEvent("effect_applied", result);
      }
    }
    return results;
  }

  resolveInline(
    effect: Record<string, unknown>,
    context: Record<string, unknown>,
  ): Record<string, unknown> {
    const handler = this._registry.resolve(String(effect.type ?? ""));
    if (handler === null) {
      return {
        applied: false,
        reason: "unknown_handler",
        type: String(effect.type ?? ""),
      };
    }
    const effectContext = deepClone(context);
    if (!("faction_deck_service" in effectContext) && this._factionDeckService !== null) {
      effectContext.faction_deck_service = this._factionDeckService;
    }
    const result = handler.apply(effect, effectContext);
    const runState = (context.run_state as RunState | undefined) ?? null;
    if (runState !== null) {
      runState.recordEvent("effect_applied", result);
    }
    return result;
  }
}
