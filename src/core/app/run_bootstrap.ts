// Source: Myriad_Ruin/src/app/run_bootstrap.gd

import { CardSystem } from "../card_system";
import { CommandResult } from "../commands/command_result";
import { DEFAULT_PORT_OPTIONS, type PortBehaviorOptions } from "../config/port_options";
import type { ContentSource } from "../content/content_source";
import { CardErrorCodes } from "../rules/error_codes";
import { CardSnapshot } from "../view/card_snapshot";
import { DEFAULT_MANIFEST_PATH } from "./bundled_content";

export interface RunBootstrapResult {
  ok: boolean;
  candidate: CardSystem;
  result: CommandResult;
}

export class RunBootstrap {
  static readonly CONTENT_MANIFEST = DEFAULT_MANIFEST_PATH;

  build(
    lineageId: string,
    rootSeed: number,
    manifestPath: string = RunBootstrap.CONTENT_MANIFEST,
    factionId = "",
    portOptions: PortBehaviorOptions = DEFAULT_PORT_OPTIONS,
    contentSource: ContentSource | null = null,
  ): RunBootstrapResult {
    const candidate = new CardSystem(portOptions);
    const loadResult = candidate.loadContent(manifestPath, contentSource);
    if (!loadResult.ok) {
      const issues: { code: string; path: string }[] = [];
      for (const issue of loadResult.errors) {
        issues.push({ code: issue.code, path: issue.file });
      }
      return {
        ok: false,
        candidate,
        result: CommandResult.failure(CardErrorCodes.CONTENT_NOT_LOADED, {
          lineage_id: lineageId,
          issues,
        }),
      };
    }
    const result = candidate._startNewRun(rootSeed, lineageId, factionId);
    if (!result.ok) {
      result.snapshot = candidate.getSnapshot().deepViewCopy();
      return { ok: false, candidate, result };
    }
    result.details.lineage = {
      status: "documented_placeholder",
      lineage_id: lineageId,
    };
    result.snapshot =
      result.snapshot !== null ? result.snapshot.deepViewCopy() : new CardSnapshot();
    return { ok: true, candidate, result };
  }
}
