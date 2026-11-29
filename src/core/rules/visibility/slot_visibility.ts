// Source: Myriad_Ruin/src/cards/rules/visibility/slot_visibility.gd

import { TargetKind } from "../../content/card_context_enum";
import type { PlacementTargetDefinition } from "../../content/placement_target_definition";

export class SlotVisibility {
  static readonly INTELLIGENCE_FULL = 5;
  static readonly PATRON_SLOT_IDS: readonly string[] = [
    "black_market.consort",
    "black_market.henchman",
  ];

  static filterTargets(
    targets: PlacementTargetDefinition[],
    ownerId: string,
    locationId: string,
    patron: boolean,
    intelligence: number,
    currentMonth = 0,
  ): PlacementTargetDefinition[] {
    const result: PlacementTargetDefinition[] = [];
    let visibleCount = 0;
    for (const definition of targets) {
      if (definition.kind !== TargetKind.SLOT || definition.ownerId !== ownerId) {
        continue;
      }
      if (!SlotVisibility._isPatronSlotVisible(locationId, String(definition.subId), patron)) {
        continue;
      }
      // 月份门到了的槽，智力挡不住（2026-11-28：拿人的支线按月开放）
      const minMonth = Number((definition.requirements as Record<string, unknown> | undefined)?.min_month ?? 0);
      const monthUnlocked = minMonth > 0 && currentMonth >= minMonth;
      if (!monthUnlocked && visibleCount > 0 && intelligence < SlotVisibility.INTELLIGENCE_FULL) {
        continue;
      }
      visibleCount += 1;
      result.push(definition);
    }
    return result;
  }

  private static _isPatronSlotVisible(
    locationId: string,
    subId: string,
    patron: boolean,
  ): boolean {
    if (locationId !== "black_market") return true;
    return patron === SlotVisibility.PATRON_SLOT_IDS.includes(subId);
  }
}
