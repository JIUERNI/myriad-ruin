// Source: Myriad_Ruin/src/cards/rules/month_flow/face_up_service.gd

import { CardType } from "../../content/card_context_enum";
import type { CardDefinition } from "../../content/card_definition";
import { asArray, deepClone, isPlainObject, maxi, toInt } from "../../gdcompat";
import { CardInstance } from "../../state/card_instance";
import { FlowState } from "../../state/flow_state";
import { RunState } from "../../state/run_state";
import { CardErrorCodes } from "../error_codes";
import { MonthFlowSupport } from "./month_flow_support";

export class FaceUpService extends MonthFlowSupport {
  override lockFaceUpIntervention(
    factionId: string,
    interventionId: string,
    cardInstanceId: string,
  ): Record<string, unknown> {
    if (!this._isReady() || this._runState === null || this._contentDb === null) {
      return this._failure(MonthFlowSupport.CODE_RUN_NOT_STARTED);
    }
    if (this._runState.phase !== RunState.PHASE_PLACEMENT) {
      return this._failure(MonthFlowSupport.CODE_WRONG_PHASE);
    }
    const flowState = this._getFlowState();
    if (toInt(flowState.begun_month, -1) !== this._runState.month) {
      return this._failure(MonthFlowSupport.CODE_MONTH_FLOW_NOT_BEGUN);
    }
    if (!this._isFactionPublic(factionId)) {
      return this._failure(CardErrorCodes.TARGET_HIDDEN);
    }
    const pending = asArray(flowState.pending_face_ups);
    let pendingIndex = -1;
    for (let index = 0; index < pending.length; index++) {
      const item = pending[index];
      if (
        isPlainObject(item) &&
        String(item.faction_id ?? "") === factionId &&
        !item.resolved
      ) {
        pendingIndex = index;
        break;
      }
    }
    if (pendingIndex < 0) {
      return this._failure(CardErrorCodes.TARGET_NOT_FOUND);
    }
    const targetItem = pending[pendingIndex] as Record<string, unknown>;
    if (targetItem.intervention_locked) {
      return this._failure(CardErrorCodes.TARGET_LOCKED);
    }
    const instance = this._runState.getInstance(cardInstanceId);
    if (instance === null) {
      return this._failure(CardErrorCodes.CARD_NOT_FOUND);
    }
    if (!this._runState.isInHand(cardInstanceId) || instance.zone !== CardInstance.ZONE_HAND) {
      return this._failure(CardErrorCodes.NOT_IN_HAND);
    }
    const card = this._contentDb.getCard(instance.definitionId);
    if (card === null || card.type !== CardType.ACTION) {
      return this._failure(CardErrorCodes.CARD_NOT_ALLOWED);
    }
    const slotCost = maxi(card.actionSlotCost, 1);
    if (this._runState.actionBudget < slotCost) {
      return this._failure(CardErrorCodes.ACTION_BUDGET_EXHAUSTED);
    }
    if (this._runState.money < maxi(card.moneyCost, 0)) {
      return this._failure(CardErrorCodes.NOT_ENOUGH_MONEY);
    }
    const eventStart = this._runState.eventLog.size();
    this._runState.removeFromHand(cardInstanceId);
    if (!this._runState.actionDiscardPile.includes(cardInstanceId)) {
      this._runState.actionDiscardPile.push(cardInstanceId);
    }
    instance.zone = CardInstance.ZONE_ACTION_DISCARD;
    instance.state = CardInstance.STATE_IDLE;
    instance.placementTargetId = "";
    this._runState.spendActionBudget(slotCost);
    this._runState.player.forceMoney(maxi(0, this._runState.money - maxi(card.moneyCost, 0)));
    this._runState.recordCardUse(card.id);
    targetItem.intervention_locked = true;
    targetItem.intervention_id = interventionId;
    flowState.pending_face_ups = pending;
    this._runState.flow.setMonthFlow(flowState);
    this._runState.advanceRevision();
    this._runState.recordEvent("face_up_intervention_locked", {
      month: this._runState.month,
      faction_id: factionId,
      intervention_id: interventionId,
      action_slot_cost: slotCost,
    });
    return {
      ok: true,
      month: this._runState.month,
      phase: this._runState.phase,
      faction_id: factionId,
      intervention_id: interventionId,
      events: this._runState.eventLog.getEventsFrom(eventStart),
    };
  }

  override _resolvePendingFaceUps(closedMonth: number): void {
    if (this._runState === null || this._contentDb === null) return;
    const flowState = this._getFlowState();
    const pending = asArray(flowState.pending_face_ups);
    for (let index = 0; index < pending.length; index++) {
      const rawItem = pending[index];
      if (!isPlainObject(rawItem)) {
        continue;
      }
      const item = rawItem;
      if (item.resolved) {
        continue;
      }
      const factionId = String(item.faction_id ?? "");
      const cardId = String(item.card_id ?? "");
      const card = this._contentDb.getCard(cardId);
      const state = this._runState.getFactionDeck(factionId);
      const collapsed = state !== null && state.collapsed;
      const interventionLocked = Boolean(item.intervention_locked);
      const disabledFlag = `${FlowState.PREFIX_FACE_UP_DISABLED_MONTH}${factionId}`;
      const disabled = toInt(this._runState.flags[disabledFlag], -1) === closedMonth;
      const preview =
        !collapsed && !disabled ? this._nextMonthPreviewForCard(card) : {};
      const defaultRefs = this._nextMonthEffectRefsForCard(card);
      const interventionRefs = this._interventionEffectRefsForCard(card);
      const effectVariant = interventionLocked ? "intervention" : "default";
      const effectRefs = interventionLocked ? interventionRefs : defaultRefs;
      if (!collapsed && !disabled && effectRefs.length > 0) {
        const dueMonth = closedMonth + 1;
        const pendingEffectId = `pending.face_up.${factionId}.${dueMonth}.${cardId}.${effectVariant}`;
        let alreadyQueued = false;
        for (const existingEffect of this._runState.pendingEffects) {
          if (String(existingEffect.id ?? "") === pendingEffectId) {
            alreadyQueued = true;
            break;
          }
        }
        if (!alreadyQueued) {
          this._runState.pendingEffects.push({
            id: pendingEffectId,
            source_kind: "face_up",
            source_id: cardId,
            faction_id: factionId,
            variant: effectVariant,
            effect_refs: [...effectRefs],
            due_month: dueMonth,
            consumed: false,
          });
          this._runState.recordEvent("face_up_effect_queued", {
            id: pendingEffectId,
            source_kind: "face_up",
            source_id: cardId,
            faction_id: factionId,
            variant: effectVariant,
            due_month: dueMonth,
            effect_refs: [...effectRefs],
          });
          if (interventionLocked) {
            this._runState.recordEvent("face_up_effect_replaced", {
              month: closedMonth,
              source_id: cardId,
              faction_id: factionId,
              intervention_id: String(item.intervention_id ?? ""),
              default_effect_refs: [...defaultRefs],
              intervention_effect_refs: [...interventionRefs],
            });
          }
        }
      } else if (interventionLocked && defaultRefs.length > 0) {
        this._runState.recordEvent("face_up_effect_intercepted", {
          month: closedMonth,
          source_id: cardId,
          faction_id: factionId,
          intervention_id: String(item.intervention_id ?? ""),
          effect_refs: [...defaultRefs],
        });
      }
      if (collapsed || disabled) {
        delete this._runState.flags[`${FlowState.PREFIX_NEXT_MONTH_PREVIEW}${factionId}`];
      }
      if (disabled) {
        delete this._runState.flags[disabledFlag];
        this._runState.recordEvent("faction_face_up_disabled", {
          month: closedMonth,
          faction_id: factionId,
          card_id: cardId,
        });
      }
      if (Object.keys(preview).length > 0) {
        this._runState.flow.setNextMonthPreview(factionId, preview);
      }
      this._runState.recordEvent("faction_face_up_resolved", {
        month: closedMonth,
        faction_id: factionId,
        card_id: cardId,
        intervention_id: String(item.intervention_id ?? ""),
        intervention_locked: Boolean(item.intervention_locked),
        collapsed,
        disabled,
        next_month_preview: deepClone(preview),
      });
      item.resolved = true;
      pending[index] = item;
    }
    flowState.pending_face_ups = pending;
    this._runState.flow.setMonthFlow(flowState);
  }

  override _nextMonthPreviewForCard(card: CardDefinition | null): Record<string, unknown> {
    if (card === null) {
      return {};
    }
    const profileValue = card.typeProfile.next_month_preview;
    if (isPlainObject(profileValue) && Object.keys(profileValue).length > 0) {
      return deepClone(profileValue);
    }
    const forecast = String(card.metadata.forecast ?? "");
    return forecast.length > 0 ? { forecast } : {};
  }

  override _nextMonthEffectRefsForCard(card: CardDefinition | null): string[] {
    return this._faceUpEffectRefs(card, "next_month_effects");
  }

  override _interventionEffectRefsForCard(card: CardDefinition | null): string[] {
    return this._faceUpEffectRefs(card, "intervention_effects");
  }

  override _faceUpEffectRefs(card: CardDefinition | null, effectKey: string): string[] {
    const result: string[] = [];
    if (card === null) {
      return result;
    }
    const rawRefs = card.typeProfile[effectKey];
    if (!Array.isArray(rawRefs)) {
      return result;
    }
    for (const rawRef of rawRefs) {
      if (typeof rawRef === "string" && rawRef.length > 0) {
        result.push(rawRef);
      }
    }
    return result;
  }
}
