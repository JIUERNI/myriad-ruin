// Source: Myriad_Ruin/src/cards/rules/action_deck_service.gd

import { CardType } from "../content/card_context_enum";
import type { CardDefinition } from "../content/card_definition";
import type { ContentDB } from "../content/content_db";
import { RuleConfig } from "../content/rule_config";
import { maxi } from "../gdcompat";
import { RngStream } from "../rng/rng_stream";
import { CardInstance } from "../state/card_instance";
import { RunState } from "../state/run_state";
import { CardErrorCodes } from "./error_codes";
import { HandService } from "./hand_service";

export class ActionDeckService {
  private _contentDb: ContentDB | null;
  private _rngStream: RngStream;
  private _handService: HandService | null;

  constructor(
    contentDb: ContentDB | null,
    rngStream: RngStream | null = null,
    handService: HandService | null = null,
  ) {
    this._contentDb = contentDb;
    this._handService = handService;
    this._rngStream = rngStream ?? new RngStream(1, "action_deck");
  }

  setSeed(seedValue: number): void {
    this._rngStream = new RngStream(seedValue, "action_deck");
  }

  startActionDeck(runState: RunState | null): number {
    if (this._contentDb === null || runState === null) return 0;
    const definitions = this._contentDb.getCardsByType(CardType.ACTION);
    if (definitions.length === 0) return 0;
    const definition = definitions[0]!;
    let count =
      runState.ruleConfig !== null
        ? runState.ruleConfig.actionCardsDrawnPerMonth
        : new RuleConfig().actionCardsDrawnPerMonth;
    count = maxi(count, 0);
    for (let index = 0; index < count; index++) {
      const instance = this._createInstance(runState, definition);
      runState.actionDrawPile.push(instance.instanceId);
    }
    this.shuffleDrawPile(runState);
    return count;
  }

  drawToHand(runState: RunState | null, count: number): CardInstance[] {
    const drawn: CardInstance[] = [];
    if (runState === null || count <= 0) return drawn;
    while (drawn.length < count) {
      if (
        this._handService !== null &&
        this._handService.hasReachedLimit(HandService.HandType.ACTION)
      ) {
        break;
      }
      if (runState.actionDrawPile.length === 0) {
        if (this.reshuffleDiscard(runState) === 0) break;
      }
      if (runState.actionDrawPile.length === 0) break;

      const instanceId = runState.actionDrawPile[0]!;
      const instance = runState.getInstance(instanceId);
      if (instance === null) {
        runState.actionDrawPile.shift();
        continue;
      }
      if (this._handService !== null) {
        const validation = this._handService.canAdd(instanceId, "action_deck_draw");
        if (!validation.ok) {
          if (validation.code === CardErrorCodes.HAND_LIMIT_REACHED) {
            break;
          }
          runState.actionDrawPile.shift();
          continue;
        }
      }
      runState.actionDrawPile.shift();
      instance.zone = CardInstance.ZONE_HAND;
      instance.state = CardInstance.STATE_IDLE;
      instance.placementTargetId = "";
      if (this._handService !== null) {
        const addResult = this._handService.addCard(instanceId, "action_deck_draw");
        if (!addResult.ok) {
          runState.actionDrawPile.unshift(instanceId);
          instance.zone = CardInstance.ZONE_ACTION_DRAW;
          break;
        }
      } else {
        runState.addToHand(instanceId);
      }
      drawn.push(instance);
    }
    return drawn;
  }

  reshuffleDiscard(runState: RunState | null): number {
    if (runState === null || runState.actionDiscardPile.length === 0) return 0;
    const count = runState.actionDiscardPile.length;
    for (const instanceId of runState.actionDiscardPile) {
      const instance = runState.getInstance(instanceId);
      if (instance !== null) {
        instance.zone = CardInstance.ZONE_ACTION_DRAW;
        instance.state = CardInstance.STATE_IDLE;
        instance.placementTargetId = "";
      }
      runState.actionDrawPile.push(instanceId);
    }
    runState.actionDiscardPile = [];
    this.shuffleDrawPile(runState);
    return count;
  }

  shuffleDrawPile(runState: RunState | null): void {
    if (runState === null) return;
    this._shuffle(runState.actionDrawPile);
  }

  getDrawCount(runState: RunState | null): number {
    return runState !== null ? runState.actionDrawPile.length : 0;
  }

  getDiscardCount(runState: RunState | null): number {
    return runState !== null ? runState.actionDiscardPile.length : 0;
  }

  private _createInstance(runState: RunState, definition: CardDefinition): CardInstance {
    const instance = CardInstance.create(
      runState.allocateInstanceId(),
      definition.id,
      RunState.OWNER_PLAYER,
      runState.month,
      "starter_action_deck",
    );
    runState.addInstance(instance);
    return instance;
  }

  private _shuffle(pile: string[]): void {
    for (let index = pile.length - 1; index > 0; index--) {
      const swapIndex = this._rngStream.randiRange(0, index);
      const temporary = pile[index]!;
      pile[index] = pile[swapIndex]!;
      pile[swapIndex] = temporary;
    }
  }
}
