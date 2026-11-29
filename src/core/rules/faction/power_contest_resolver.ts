// Source: Myriad_Ruin/src/cards/rules/faction/power_contest_resolver.gd

import type { FactionCondition } from "../../state/faction_condition";

export interface PowerContestVerdict {
  passed: boolean;
  reason: string;
  attacker_power: number;
  defender_power: number;
}

export class PowerContestResolver {
  static readonly REASON_ZERO_POWER = "defender_zero_power";
  static readonly REASON_COMPARE = "power_compare";
  static readonly REASON_MISSING = "defender_missing";

  static compare(attackerPower: number, defender: FactionCondition | null): PowerContestVerdict {
    if (defender === null) {
      return {
        passed: false,
        reason: PowerContestResolver.REASON_MISSING,
        attacker_power: attackerPower,
        defender_power: 0,
      };
    }
    const defenderPower = defender.power();
    if (defenderPower === 0) {
      return {
        passed: true,
        reason: PowerContestResolver.REASON_ZERO_POWER,
        attacker_power: attackerPower,
        defender_power: 0,
      };
    }
    return {
      passed: attackerPower >= defenderPower,
      reason: PowerContestResolver.REASON_COMPARE,
      attacker_power: attackerPower,
      defender_power: defenderPower,
    };
  }

  static resolveContest(
    attackerScore: number,
    defenderCondition: FactionCondition | null,
  ): PowerContestVerdict {
    return PowerContestResolver.compare(attackerScore, defenderCondition);
  }
}
