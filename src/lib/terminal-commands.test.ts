import { describe, expect, it } from "vitest";
import {
  COMMAND_NAMES,
  COMMANDS,
  closestCommand,
  editDistance,
  findCommand,
  GROUPS,
} from "./terminal-commands";

describe("the command registry", () => {
  it("describes every command completely and in a known group", () => {
    for (const command of COMMANDS) {
      expect(GROUPS).toContain(command.group);
      expect(command.usage.startsWith(command.name)).toBe(true);
      expect(command.summary).not.toBe("");
      expect(command.details.length).toBeGreaterThan(0);
    }
    expect(new Set(COMMAND_NAMES).size).toBe(COMMAND_NAMES.length);
  });

  it("finds a command by name or alias", () => {
    expect(findCommand("ls")?.name).toBe("ls");
    expect(findCommand("fetch")?.name).toBe("neofetch");
    expect(findCommand("nope")).toBeUndefined();
  });
});

describe("editDistance", () => {
  it("counts inserts, deletes and swaps", () => {
    expect(editDistance("", "")).toBe(0);
    expect(editDistance("ls", "ls")).toBe(0);
    expect(editDistance("sl", "ls")).toBe(2);
    expect(editDistance("hlep", "help")).toBe(2);
    expect(editDistance("cat", "cats")).toBe(1);
    expect(editDistance("", "abc")).toBe(3);
  });
});

describe("closestCommand", () => {
  it("suggests the nearest command within two edits", () => {
    expect(closestCommand("hlep")).toBe("help");
    expect(closestCommand("pws")).toBe("pwd");
    expect(closestCommand("neofech")).toBe("neofetch");
  });

  it("suggests nothing when everything is far away", () => {
    expect(closestCommand("xylophone")).toBeUndefined();
  });
});
