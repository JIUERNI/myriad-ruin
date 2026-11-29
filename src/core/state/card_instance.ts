// Source: Myriad_Ruin/src/cards/runtime/card_instance.gd

import { asDict, deepClone, toInt } from "../gdcompat";

export class CardInstance {
  static readonly ZONE_ACTION_DRAW = "action_draw";
  static readonly ZONE_ACTION_DISCARD = "action_discard";
  static readonly ZONE_HAND = "hand";
  static readonly ZONE_TARGET = "target";
  static readonly ZONE_FACTION_DECK = "faction_deck";
  static readonly ZONE_RESOLVED = "resolved";
  static readonly ZONE_DESTROYED = "destroyed";

  static readonly STATE_IDLE = "idle";
  static readonly STATE_RESERVED = "reserved";
  static readonly STATE_PLACED = "placed";
  static readonly STATE_RESOLVING = "resolving";
  static readonly STATE_RESOLVED = "resolved";
  static readonly STATE_DESTROYED = "destroyed";

  instanceId = "";
  definitionId = "";
  ownerId = "";
  zone: string = CardInstance.ZONE_ACTION_DRAW;
  placementTargetId = "";
  state: string = CardInstance.STATE_IDLE;
  modifiers: Record<string, unknown> = {};
  createdMonth = 0;
  source = "";

  static create(
    instanceId: string,
    definitionId: string,
    ownerId: string,
    createdMonth: number,
    source: string,
  ): CardInstance {
    const instance = new CardInstance();
    instance.instanceId = instanceId;
    instance.definitionId = definitionId;
    instance.ownerId = ownerId;
    instance.createdMonth = createdMonth;
    instance.source = source;
    return instance;
  }

  isInZone(value: string): boolean {
    return this.zone === value;
  }

  isAvailableInHand(): boolean {
    return this.zone === CardInstance.ZONE_HAND && this.state === CardInstance.STATE_IDLE;
  }

  isPlaced(): boolean {
    return this.zone === CardInstance.ZONE_TARGET && this.state === CardInstance.STATE_PLACED;
  }

  toDictionary(): Record<string, unknown> {
    return {
      instance_id: this.instanceId,
      definition_id: this.definitionId,
      owner_id: this.ownerId,
      zone: this.zone,
      placement_target_id: this.placementTargetId,
      state: this.state,
      modifiers: deepClone(this.modifiers),
      created_month: this.createdMonth,
      source: this.source,
    };
  }

  static fromDictionary(data: Record<string, unknown>): CardInstance {
    const instance = CardInstance.create(
      String(data.instance_id ?? ""),
      String(data.definition_id ?? ""),
      String(data.owner_id ?? ""),
      toInt(data.created_month, 0),
      String(data.source ?? ""),
    );
    instance.zone = String(data.zone ?? CardInstance.ZONE_ACTION_DRAW);
    instance.placementTargetId = String(data.placement_target_id ?? "");
    instance.state = String(data.state ?? CardInstance.STATE_IDLE);
    instance.modifiers = deepClone(asDict(data.modifiers));
    return instance;
  }

  copyForPreflight(): CardInstance {
    const copy = CardInstance.create(
      this.instanceId,
      this.definitionId,
      this.ownerId,
      this.createdMonth,
      this.source,
    );
    copy.zone = this.zone;
    copy.placementTargetId = this.placementTargetId;
    copy.state = this.state;
    copy.modifiers = deepClone(this.modifiers);
    return copy;
  }
}
