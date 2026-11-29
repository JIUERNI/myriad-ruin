// Pure TypeScript domain core barrel & ergonomic session API.

import type { CommandResult } from "./commands/command_result";
import { DEFAULT_PORT_OPTIONS, type PortBehaviorOptions } from "./config/port_options";
import { GameSession, type PublishListener } from "./domain/game_session";
import type { PlayerView } from "./view/player/player_view";
import { ViewRequest } from "./view/player/view_request";

export interface CreateSessionOptions {
  portOptions?: PortBehaviorOptions;
  onPublish?: PublishListener;
}

export function createSession(
  options?: CreateSessionOptions | PortBehaviorOptions,
): GameSession {
  if (!options) {
    return new GameSession(DEFAULT_PORT_OPTIONS, null);
  }
  if ("enableExposureMonthlyDecayFix" in options) {
    return new GameSession(options, null);
  }
  return new GameSession(
    options.portOptions ?? DEFAULT_PORT_OPTIONS,
    options.onPublish ?? null,
  );
}

export function submit(
  session: GameSession,
  command: Record<string, unknown>,
): CommandResult {
  return session.submit(command);
}

export function view(
  session: GameSession,
  requestOrKind: ViewRequest | string,
  opts?: { factionId?: string; locationId?: string; month?: number },
): PlayerView {
  return session.view(requestOrKind, opts);
}

export * from "./app/bundled_content";
export * from "./app/run_bootstrap";
export * from "./app/run_context_factory";
export * from "./card_system";
export * from "./commands/command_factory";
export * from "./commands/command_finalizer";
export * from "./commands/command_ids";
export * from "./commands/command_pipeline";
export * from "./commands/command_registry";
export * from "./commands/command_result";
export * from "./commands/command_transaction";
export * from "./commands/faction_insert_position_query";
export * from "./commands/game_command";
export * from "./commands/game_context";
export * from "./commands/month_flow_result_assembler";
export * from "./config/port_options";
export * from "./content";
export * from "./domain/game_session";
export * from "./domain/player_view_provider";
export * from "./domain/publish_policy";
export * from "./domain/view_builder";
export * from "./gdcompat";
export * from "./rng/rng_stream";
export * from "./rules";
export * from "./state";
export * from "./view";
