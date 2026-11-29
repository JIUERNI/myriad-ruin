// Source: Myriad_Ruin/src/cards/rules/faction/faction_card_resolver.gd

import type { FactionCardContext } from "./faction_card_context";
import { FactionCardHandlerRegistry } from "./faction_card_handler_registry";

export class FactionCardResolver {
  private _registry: FactionCardHandlerRegistry;

  constructor(registry: FactionCardHandlerRegistry | null = null) {
    this._registry = registry !== null ? registry : new FactionCardHandlerRegistry();
  }

  getRegistry(): FactionCardHandlerRegistry {
    return this._registry;
  }

  resolve(context: FactionCardContext | null): Record<string, unknown>[] {
    if (context === null || context.card === null) {
      return [];
    }
    let handlerId = String(context.card.typeProfile.handler_id ?? "default");
    if (handlerId.length === 0) {
      handlerId = "default";
    }
    return this._registry.handle(context, handlerId);
  }
}
