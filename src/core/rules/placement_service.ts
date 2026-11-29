// Source: Myriad_Ruin/src/cards/rules/placement_service.gd

import { DEFAULT_PORT_OPTIONS, type PortBehaviorOptions } from "../config/port_options";
import type { ContentDB } from "../content/content_db";
import type { RunState } from "../state/run_state";
import type { StateResult } from "../state/state_result";
import type { ValidationResult } from "../state/validation_result";
import { ExposureService } from "./exposure_service";
import type { FactionDeckService } from "./faction/faction_deck_service";
import type { HandService } from "./hand_service";
import { PlacementCommitter } from "./placement/placement_committer";
import { PlacementValidator } from "./placement/placement_validator";
import { ResolutionRunner } from "./placement/resolution_runner";
import type { CheckExecutor } from "./resolution/check_executor";
import type { EffectResolver } from "./resolution/effect_resolver";

export class PlacementService {
  private _validator: PlacementValidator;
  private _committer: PlacementCommitter;
  private _runner: ResolutionRunner;

  constructor(
    contentDb: ContentDB | null,
    runState: RunState | null,
    exposureService: ExposureService | null = null,
    handService: HandService | null = null,
    portOptions: PortBehaviorOptions = DEFAULT_PORT_OPTIONS,
  ) {
    let resolvedExposure = exposureService;
    if (resolvedExposure === null && contentDb !== null) {
      resolvedExposure = new ExposureService(runState, contentDb.getRuleConfig());
    }
    this._validator = new PlacementValidator(contentDb, runState, handService);
    this._runner = new ResolutionRunner(
      contentDb,
      runState,
      resolvedExposure,
      handService,
      portOptions,
    );
    this._committer = new PlacementCommitter(
      contentDb,
      runState,
      resolvedExposure,
      handService,
      this._validator,
      this._runner,
    );
  }

  getValidator(): PlacementValidator {
    return this._validator;
  }

  getCommitter(): PlacementCommitter {
    return this._committer;
  }

  setFactionDeckService(factionDeckService: FactionDeckService | null): void {
    this._validator.setFactionDeckService(factionDeckService);
    this._committer.setFactionDeckService(factionDeckService);
    this._runner.setFactionDeckService(factionDeckService);
  }

  setResolutionServices(
    checkExecutor: CheckExecutor | null,
    effectResolver: EffectResolver | null,
  ): void {
    this._runner.setResolutionServices(checkExecutor, effectResolver);
  }

  validate(
    instanceId: string,
    targetId: string,
    position = 0,
    context: Record<string, unknown> = {},
  ): ValidationResult {
    return this._validator.validate(instanceId, targetId, position, context);
  }

  commit(
    instanceId: string,
    targetId: string,
    position = 0,
    commandContext: Record<string, unknown> = {},
  ): StateResult {
    return this._committer.commit(instanceId, targetId, position, commandContext);
  }

  validateReturnToHand(instanceId: string): ValidationResult {
    return this._validator.validateReturnToHand(instanceId);
  }

  returnToHand(instanceId: string): StateResult {
    return this._committer.returnToHand(instanceId);
  }

  validateRelocation(instanceId: string, targetId: string): ValidationResult {
    return this._validator.validateRelocation(instanceId, targetId);
  }

  relocate(instanceId: string, targetId: string): StateResult {
    return this._committer.relocate(instanceId, targetId);
  }
}
