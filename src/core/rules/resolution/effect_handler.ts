// Source: Myriad_Ruin/src/cards/rules/resolution/effect_handler.gd

import { CardType } from "../../content/card_context_enum";
import type { ContentDB } from "../../content/content_db";
import { ContentUtils } from "../../content/content_utils";
import { PlacementTargetDefinition } from "../../content/placement_target_definition";
import { asDict, deepClone, dictMerge, gdRound, isPlainObject, maxi, toFloat, toInt } from "../../gdcompat";
import { RngStream } from "../../rng/rng_stream";
import { CardInstance } from "../../state/card_instance";
import { RunState } from "../../state/run_state";
import type { StateResult } from "../../state/state_result";
import type { TargetState } from "../../state/target_state";
import type { ExposureService } from "../exposure_service";
import type { FactionDeckService } from "../faction/faction_deck_service";
import { FactionIntelService } from "../faction/faction_intel_service";
import { HandService } from "../hand_service";
import { PersonnelService } from "../person/personnel_service";
import { VisionService } from "../vision/vision_service";

export class EffectHandler {
  apply(effect: Record<string, unknown>, context: Record<string, unknown>): Record<string, unknown> {
    const runState = (context.run_state as RunState | undefined) ?? null;
    const params = asDict(effect.params);
    const effectType = String(effect.type ?? "");
    const result: Record<string, unknown> = {
      effect_id: String(effect.id ?? ""),
      type: effectType,
      applied: false,
      reason: "unsupported",
    };
    if (runState === null) {
      result.reason = "run_state_unavailable";
      return result;
    }

    switch (effectType) {
      case "money": {
        const before = runState.money;
        const op = String(params.op ?? "add");
        if (op === "multiply") {
          runState.player.forceMoney(
            maxi(0, Math.trunc(gdRound(runState.money * toFloat(params.factor, 1.0)))),
          );
        } else {
          runState.player.forceMoney(maxi(0, runState.money + toInt(params.amount, 0)));
        }
        dictMerge(
          result,
          {
            applied: true,
            reason: "applied",
            before,
            after: runState.money,
            delta: runState.money - before,
          },
          true,
        );
        break;
      }
      case "attribute": {
        const key = String(params.attribute ?? "");
        const amount = toInt(params.amount, 0);
        const slotTraining =
          context.target instanceof PlacementTargetDefinition ||
          String(params.source_kind ?? "") === "slot_training";
        let softCap = -1;
        if (slotTraining && amount > 0 && runState.ruleConfig !== null) {
          softCap = runState.ruleConfig.attributeSlotSoftCap;
        }
        const mutation = runState.player.applyAttribute(key, amount, softCap);
        if (!mutation.ok) {
          result.reason = "unsupported_attribute";
          return result;
        }
        dictMerge(
          result,
          {
            applied: true,
            reason: "applied",
            attribute: key,
            before: toInt(mutation.details.before, 0),
            after: toInt(mutation.details.after, 0),
            delta: toInt(mutation.details.delta, 0),
            capped_by_soft_cap: Boolean(mutation.details.capped_by_soft_cap ?? false),
          },
          true,
        );
        break;
      }
      case "faction_power": {
        let powerFactionId = String(params.faction_id ?? "");
        if (powerFactionId.length === 0) {
          powerFactionId = String(context.faction_id ?? "");
        }
        const powerDeck = runState.getFactionDeck(powerFactionId);
        if (powerDeck === null) {
          result.reason = "faction_not_found";
          return result;
        }
        let powerAmount = toInt(params.amount, 0);
        const amountConfig = String(params.amount_config ?? "");
        if (amountConfig.length > 0 && runState.ruleConfig !== null) {
          if (amountConfig === "faction_power_face_up_recruit_bonus") {
            powerAmount = runState.ruleConfig.factionPowerFaceUpRecruitBonus;
          } else if (amountConfig === "faction_power_contact_insert_bonus") {
            powerAmount = runState.ruleConfig.factionPowerContactInsertBonus;
          }
        }
        const powerChange = powerDeck.condition.applyPower(
          powerAmount,
          `effect:${String(effect.id ?? "")}`,
          runState.month,
        );
        runState.recordEvent("faction_power_changed", {
          faction_id: powerFactionId,
          from: toInt(powerChange.details.from, 0),
          to: toInt(powerChange.details.to, 0),
          delta: toInt(powerChange.details.delta, 0),
          reason: String(powerChange.details.reason ?? ""),
          month: runState.month,
        });
        dictMerge(
          result,
          {
            applied: true,
            reason: "applied",
            faction_id: powerFactionId,
            before: toInt(powerChange.details.from, 0),
            after: toInt(powerChange.details.to, 0),
            delta: toInt(powerChange.details.delta, 0),
          },
          true,
        );
        break;
      }
      case "sanity": {
        const sanityMutation = runState.player.applySanity(
          toInt(params.amount, 0),
          `effect:${String(effect.id ?? "")}`,
        );
        dictMerge(
          result,
          {
            applied: sanityMutation.ok,
            reason: sanityMutation.ok ? "applied" : sanityMutation.code,
            sanity: toInt(sanityMutation.details.after, runState.player.sanity()),
          },
          true,
        );
        break;
      }
      case "erosion": {
        const erosionMutation = runState.player.advanceErosion(
          `effect:${String(effect.id ?? "")}`,
        );
        runState.noteErosionEvidence();
        dictMerge(
          result,
          {
            applied: erosionMutation.ok,
            reason: erosionMutation.ok ? "applied" : erosionMutation.code,
            erosion: runState.player.erosion(),
          },
          true,
        );
        break;
      }
      case "clue": {
        const mode = String(params.op ?? "add");
        if (mode === "false_info") {
          const falseCount = runState.addFalseClue();
          runState.recordEvent("false_faction_info_unlocked", {
            source_id: effect.id ?? "",
            count: falseCount,
          });
          dictMerge(result, { applied: true, reason: "false_info", count: falseCount }, true);
        } else {
          const delta = toInt(params.amount, 1);
          runState.addClues(delta);
          const nodeId = this._nodeIdFromContext(context);
          let granted: Record<string, unknown> = {};
          if (nodeId.length > 0) {
            granted = new VisionService(runState, runState.ruleConfig).grantClue(nodeId);
          }
          dictMerge(
            result,
            {
              applied: true,
              reason: "applied",
              delta,
              count: runState.clueCount,
              node_id: nodeId,
              clue: granted,
            },
            true,
          );
        }
        break;
      }
      case "contact": {
        const limit = toInt(params.global_limit, 3);
        if (runState.contactGrants >= limit) {
          runState.rumorCount += 1;
          dictMerge(
            result,
            { applied: true, reason: "rumor_after_limit", count: runState.rumorCount },
            true,
          );
        } else {
          const issued = this._issueCard(
            context,
            String(params.card_id ?? "card.contact.placeholder"),
            "tavern_talk",
          );
          if (issued.length === 0) {
            result.reason = "card_issue_failed";
            return result;
          }
          runState.contactGrants += 1;
          dictMerge(
            result,
            {
              applied: true,
              reason: "card_granted",
              instance_id: issued,
              count: runState.contactGrants,
            },
            true,
          );
        }
        break;
      }
      case "person": {
        const wantedCardId = String(params.card_id ?? "card.person.placeholder");
        // once_only：这个人已经在局里了，就不再发第二张（2026-11-29）
        if (params.once_only === true && runState.persons !== null) {
          const already = runState.persons.hasDefinition(wantedCardId);
          if (already) {
            dictMerge(result, { applied: false, reason: "person_already_owned" }, true);
            break;
          }
        }
        const instanceId = this._issueCard(context, wantedCardId, "brothel_befriend");
        dictMerge(
          result,
          {
            applied: instanceId.length > 0,
            reason: instanceId.length > 0 ? "card_granted" : "card_issue_failed",
            instance_id: instanceId,
          },
          true,
        );
        break;
      }
      case "dark_card": {
        const contentDb = (context.content_db as ContentDB | undefined) ?? null;
        const handService = (context.hand_service as HandService | undefined) ?? null;
        if (contentDb === null || handService === null) {
          result.reason = "dark_acquisition_dependency_unavailable";
          return result;
        }
        // 丙（2026-11-29）：抄录这类效果直接进仓，不占手牌
        const forceVault = (params as Record<string, unknown>).to_vault === true;
        const handCheck = forceVault
          ? { ok: true }
          : handService.enforceHandLimit(HandService.HandType.DARK);
        let toVault = forceVault;
        if (!handCheck.ok) {
          // 手牌塞满 -> 进暗牌仓（2026-11-28）；仓也满才真拿不到
          const vaultCap = runState.ruleConfig?.darkVaultCapacity ?? 3;
          if (runState.darkVault.length < vaultCap) {
            toVault = true;
          } else {
            result.reason = "dark_hand_limit_reached";
            return result;
          }
        }
        const darkPool = contentDb.getCardsByType(CardType.DARK);
        if (darkPool.length === 0) {
          result.reason = "dark_pool_empty";
          return result;
        }
        let acquisitionRng = runState.getRngStream("dark_acquisition");
        if (acquisitionRng === null) {
          acquisitionRng = new RngStream(runState.rootSeed, "dark_acquisition");
          runState.rngStreams.dark_acquisition = acquisitionRng;
        }
        const selectedIndex = acquisitionRng.randiRange(0, darkPool.length - 1);
        const selectedCardId = darkPool[selectedIndex]!.id;
        const darkInstanceId = this._issueCard(context, selectedCardId, "dark_acquisition");
        if (darkInstanceId.length === 0) {
          result.reason = "card_issue_failed";
          return result;
        }
        if (toVault) {
          const cap = runState.ruleConfig?.darkVaultCapacity ?? 3;
          if (runState.darkVault.length < cap) {
            runState.hand = runState.hand.filter((id) => id !== darkInstanceId);
            runState.darkVault.push(darkInstanceId);
          } else {
            toVault = false; // 仓满就留在手里
          }
        }
        dictMerge(
          result,
          {
            applied: true,
            reason: toVault ? "dark_card_acquired_to_vault" : "dark_card_acquired",
            card_id: selectedCardId,
            instance_id: darkInstanceId,
            to_vault: toVault,
          },
          true,
        );
        break;
      }
      case "hand_card_remove": {
        const removeContentDb = (context.content_db as ContentDB | undefined) ?? null;
        const removeHandService = (context.hand_service as HandService | undefined) ?? null;
        if (removeContentDb === null || removeHandService === null) {
          result.reason = "hand_card_remove_dependency_unavailable";
          return result;
        }
        const cardTypeName = String(params.card_type ?? "any");
        const removeCount = maxi(1, toInt(params.count, 1));
        const removed: string[] = [];
        for (const instanceId of [...runState.hand]) {
          if (removed.length >= removeCount) break;
          const instance = runState.getInstance(instanceId);
          if (instance === null) continue;
          const definition = removeContentDb.getCard(instance.definitionId);
          if (definition === null) continue;
          if (
            cardTypeName !== "any" &&
            definition.type !== ContentUtils.cardTypeFromString(cardTypeName)
          ) {
            continue;
          }
          let removal: StateResult;
          if (definition.type === CardType.ACTION) {
            removal = removeHandService.moveToDiscard(
              instanceId,
              `face_up_effect:${String(effect.id ?? "")}`,
            );
          } else {
            removal = removeHandService.removeCard(
              instanceId,
              `face_up_effect:${String(effect.id ?? "")}`,
            );
            if (removal.ok) {
              instance.zone = CardInstance.ZONE_DESTROYED;
              instance.state = CardInstance.STATE_DESTROYED;
            }
          }
          if (removal.ok) {
            removed.push(instanceId);
          }
        }
        dictMerge(
          result,
          {
            applied: true,
            reason: removed.length > 0 ? "applied" : "no_matching_card",
            card_type: cardTypeName,
            removed,
          },
          true,
        );
        break;
      }
      case "exposure": {
        const amount = toInt(params.amount, 0);
        const exposureService = (context.exposure_service as ExposureService | undefined) ?? null;
        if (exposureService !== null) {
          const view = exposureService.apply(
            amount,
            "effect",
            String(effect.id ?? ""),
            "on_commit",
            "resolution",
          );
          runState.recordEvent("exposure_applied", {
            amount,
            total: view.total,
            month_delta: view.monthDelta,
            source_id: effect.id ?? "",
            timing: "on_commit",
          });
          dictMerge(
            result,
            { applied: true, reason: "applied", delta: amount, total: view.total },
            true,
          );
        } else {
          result.reason = "exposure_service_unavailable";
        }
        break;
      }
      case "unlock": {
        const factionId = String(params.faction_id ?? "nantianmen");
        const unlocks = runState.flow.unlockedFactions();
        unlocks[factionId] = true;
        runState.flow.setUnlockedFactions(unlocks);
        dictMerge(result, { applied: true, reason: "applied", faction_id: factionId }, true);
        break;
      }
      case "faction_stance": {
        const faction = String(context.faction_id ?? "");
        const deck = runState.getFactionDeck(faction);
        if (deck === null) {
          result.reason = "faction_not_found";
        } else {
          runState.lastFactionIntel = {
            faction_id: faction,
            stance: deck.stance,
            month: runState.month,
          };
          dictMerge(
            result,
            {
              applied: true,
              reason: "stance_read",
              faction_id: faction,
              stance: deck.stance,
            },
            true,
          );
        }
        break;
      }
      case "location_close": {
        const locationId = String(params.location_id ?? "");
        const months = maxi(1, toInt(params.months, 1));
        if (locationId.length === 0) {
          result.reason = "location_id_missing";
          return result;
        }
        runState.flow.setLocationClosedUntil(locationId, runState.month + months);
        runState.recordEvent("location_closed", {
          location_id: locationId,
          until_month: runState.month + months,
        });
        dictMerge(
          result,
          {
            applied: true,
            reason: "closed",
            location_id: locationId,
            until_month: runState.month + months,
          },
          true,
        );
        break;
      }
      case "industry_raid": {
        let industryFactionId = String(params.faction_id ?? "");
        if (industryFactionId.length === 0) {
          industryFactionId = String(context.faction_id ?? "");
        }
        if (!runState.industry) {
          result.reason = "industry_state_unavailable";
          return result;
        }
        const raided = runState.industry.raid(industryFactionId);
        let powerPenalty = 0;
        let powerBefore = 0;
        let powerAfter = 0;
        if (raided) {
          const industryDeck = runState.getFactionDeck(industryFactionId);
          if (industryDeck !== null && runState.ruleConfig !== null) {
            powerBefore = industryDeck.condition.power();
            const powerResult = industryDeck.condition.applyPower(
              -runState.ruleConfig.factionPowerIndustryRaidPenalty,
              "industry_raid",
              runState.month,
            );
            powerAfter = toInt(powerResult.details.to, powerBefore);
            powerPenalty = powerBefore - powerAfter;
          }
        }
        runState.recordEvent("industry_raided", {
          faction_id: industryFactionId,
          raided,
          power_penalty: powerPenalty,
          power_before: powerBefore,
          power_after: powerAfter,
          month: runState.month,
        });
        dictMerge(
          result,
          {
            applied: raided,
            reason: raided ? "raided" : "no_industry",
            faction_id: industryFactionId,
            power_penalty: powerPenalty,
          },
          true,
        );
        break;
      }
      case "faction_intel": {
        const intelFactionId = String(context.faction_id ?? "");
        const intelService = new FactionIntelService(
          runState,
          (context.content_db as ContentDB | undefined) ?? null,
        );
        const intelResult = intelService.gather(intelFactionId);
        dictMerge(
          result,
          {
            applied: intelResult.ok,
            reason: intelResult.ok ? "applied" : intelResult.code,
            faction_id: intelFactionId,
            intel: deepClone(intelResult.details),
          },
          true,
        );
        break;
      }
      case "faction_personnel": {
        const personInstance = (context.instance as CardInstance | undefined) ?? null;
        const personFactionId = String(context.faction_id ?? "");
        if (personInstance === null) {
          result.reason = "person_instance_unavailable";
          return result;
        }
        const personnelService = new PersonnelService(
          runState,
          (context.content_db as ContentDB | undefined) ?? null,
          (context.exposure_service as ExposureService | undefined) ?? null,
          (context.faction_deck_service as FactionDeckService | undefined) ?? null,
        );
        const personnelResult = personnelService.assign(
          personInstance.instanceId,
          personFactionId,
          true,
          (context.target_state as TargetState | undefined) ?? null,
        );
        dictMerge(
          result,
          {
            applied: personnelResult.ok,
            reason: personnelResult.ok ? "applied" : personnelResult.code,
            faction_id: personFactionId,
            personnel: deepClone(personnelResult.details),
          },
          true,
        );
        break;
      }
      case "faction_pollution": {
        const factionDeckService =
          (context.faction_deck_service as FactionDeckService | undefined) ?? null;
        if (factionDeckService === null) {
          result.reason = "faction_deck_service_unavailable";
          return result;
        }
        let factionId = String(params.faction_id ?? "");
        if (factionId.length === 0) {
          factionId = String(context.faction_id ?? "");
        }
        const amount = toInt(params.amount, 0);
        const mutation = factionDeckService.applyPollution(factionId, amount, true);
        if (!(mutation.ok ?? false)) {
          result.reason = String(mutation.code ?? "pollution_apply_failed");
          return result;
        }
        dictMerge(
          result,
          {
            applied: true,
            reason: "applied",
            faction_id: factionId,
            amount,
            pollution: toInt(mutation.pollution, 0),
            collapsed: Boolean(mutation.collapsed ?? false),
          },
          true,
        );
        break;
      }
    }

    return result;
  }

  private _nodeIdFromContext(context: Record<string, unknown>): string {
    const target = context.target;
    let ownerId = "";
    if (target instanceof PlacementTargetDefinition) {
      ownerId = target.ownerId;
    } else if (isPlainObject(target)) {
      ownerId = String(target.owner_id ?? "");
    }
    if (ownerId.startsWith("node.")) {
      return ownerId.slice(5);
    }
    return String(context.node_id ?? "");
  }

  private _issueCard(
    context: Record<string, unknown>,
    cardId: string,
    source: string,
  ): string {
    const runState = (context.run_state as RunState | undefined) ?? null;
    const contentDb = (context.content_db as ContentDB | undefined) ?? null;
    const handService = (context.hand_service as HandService | undefined) ?? null;
    if (runState === null || contentDb === null || handService === null) return "";
    const definition = contentDb.getCard(cardId);
    if (definition === null) return "";
    if (
      definition.type === CardType.PERSON &&
      !handService.enforceHandLimit(HandService.HandType.PERSON).ok
    ) {
      return "";
    }
    if (
      definition.type === CardType.DARK &&
      !handService.enforceHandLimit(HandService.HandType.DARK).ok
    ) {
      return "";
    }
    if (
      definition.type === CardType.ITEM &&
      !handService.enforceHandLimit(HandService.HandType.ITEM).ok
    ) {
      return "";
    }
    const instance = CardInstance.create(
      runState.allocateInstanceId(),
      cardId,
      RunState.OWNER_PLAYER,
      runState.month,
      source,
    );
    runState.addInstance(instance);
    runState.addToHand(instance.instanceId);
    instance.zone = CardInstance.ZONE_HAND;
    if (definition.type === CardType.ITEM) {
      const itemFactionId = String(definition.typeProfile.faction_id ?? "");
      runState.items.add(instance.instanceId, definition.id, definition.subtype, itemFactionId);
    } else if (definition.type === CardType.PERSON) {
      runState.persons.add(instance.instanceId, definition.id, definition.typeProfile);
    }
    runState.recordEvent("hand_card_added", { instance_id: instance.instanceId, reason: source });
    return instance.instanceId;
  }
}
