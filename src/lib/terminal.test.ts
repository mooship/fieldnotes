import { describe, expect, it } from "vitest";
import { CHEATS, runCommand, type TerminalContext } from "./terminal";

const ctx: TerminalContext = {
  windows: ["welcome", "writing", "projects", "personal", "invaders"],
  pages: [
    { name: "now", path: "/now", description: "what I am doing now" },
    { name: "work", path: "/work", description: "the condensed CV" },
  ],
  posts: [
    { slug: "hello-world", title: "Hello world", date: "1 Jan 2026" },
    { slug: "turning-28", title: "Turning 28", date: "2 Feb 2026" },
  ],
};

const text = (input: string) => runCommand(input, ctx).lines.join("\n");

describe("runCommand", () => {
  it("lists the commands for help and for an empty line", () => {
    expect(text("help")).toContain("ls");
    expect(runCommand("   ", ctx).lines).toEqual([]);
  });

  it("is case and whitespace tolerant", () => {
    expect(text("  HELP  ")).toBe(text("help"));
  });

  it("says who and what this is", () => {
    expect(text("whoami")).toContain("Timothy Brits");
    expect(text("about")).toContain("Pretoria");
  });

  it("lists posts and pages", () => {
    expect(text("ls")).toContain("writing/");
    expect(text("ls writing")).toContain("hello-world.md");
    expect(text("ls pages")).toContain("now");
    expect(text("ls programs")).toContain("invaders.exe");
    expect(text("ls nowhere")).toContain("No such folder");
  });

  it("opens a post, page or window by name", () => {
    expect(runCommand("cat turning-28", ctx).action).toEqual({
      type: "navigate",
      path: "/blog/turning-28",
    });
    expect(runCommand("open now", ctx).action).toEqual({
      type: "navigate",
      path: "/now",
    });
    expect(runCommand("open writing", ctx).action).toEqual({
      type: "open-window",
      id: "writing",
    });
    expect(runCommand("open hello-world.md", ctx).action).toEqual({
      type: "navigate",
      path: "/blog/hello-world",
    });
    expect(runCommand("cat work", ctx).action).toEqual({
      type: "navigate",
      path: "/work",
    });
    expect(text("open ghost")).toContain("Cannot open");
    expect(text("cat ghost")).toContain("No such file");
    expect(text("cat")).toContain("Usage");
    expect(text("open")).toContain("Usage");
  });

  it("clears, and toggles sound", () => {
    expect(runCommand("clear", ctx).action).toEqual({ type: "clear" });
    expect(runCommand("sound on", ctx).action).toEqual({
      type: "sound",
      enabled: true,
    });
    expect(runCommand("sound off", ctx).action).toEqual({
      type: "sound",
      enabled: false,
    });
    expect(text("sound")).toContain("Usage");
  });

  it("echoes text back", () => {
    expect(text("echo hello  there")).toBe("hello there");
  });

  it("has a game cheat for every table entry", () => {
    for (const [phrase, reply] of Object.entries(CHEATS)) {
      expect(runCommand(phrase, ctx).lines).toEqual(reply);
    }
    expect(Object.keys(CHEATS).length).toBeGreaterThanOrEqual(10);
  });

  it("refuses sudo and reports unknown commands", () => {
    expect(text("sudo rm -rf /")).toContain("Nice try");
    expect(text("frobnicate")).toContain("command not found");
  });
});
