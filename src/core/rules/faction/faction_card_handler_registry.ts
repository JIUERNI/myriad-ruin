// Source: Myriad_Ruin/src/cards/rules/faction/faction_card_handler_registry.gd

import type { FactionCardContext } from "./faction_card_context";
import { FactionCardHandler } from "./faction_card_handler";

export class FactionCardHandlerRegistry {
  private _handlers: Map<string, FactionCardHandler> = new Map();

  constructor() {
    this.register("default", new FactionCardHandler());
    this.register("empty", new FactionCardHandler());
  }

  register(handlerId: string, handler: FactionCardHandler | null): void {
    if (handlerId.length === 0 || handler === null) {
      return;
    }
    this._handlers.set(handlerId, handler);
  }

  resolve(handlerId: string): FactionCardHandler | null {
    return this._handlers.get(handlerId) ?? null;
  }

  handle(context: FactionCardContext, handlerId: string): Record<string, unknown>[] {
    const handler = this.resolve(handlerId);
    if (handler === null) {
      return [];
    }
    return handler.handle(context);
  }
}
