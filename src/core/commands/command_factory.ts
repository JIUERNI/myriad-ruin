// Source: Myriad_Ruin/src/core/command/command_factory.gd

import type { CommandRegistry } from "./command_registry";
import type { GameCommand } from "./game_command";

export class CommandFactory {
  static create(
    command: Record<string, unknown>,
    registry: CommandRegistry,
  ): GameCommand | null {
    const commandId = String(command.type ?? command.command ?? "");
    const CommandCtor = registry.constructorFor(commandId);
    if (CommandCtor === null) {
      return null;
    }
    const cmd = new CommandCtor();
    cmd.configure(command);
    return cmd;
  }
}
