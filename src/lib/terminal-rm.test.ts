import { describe, expect, it } from "vitest";
import { buildFs, type RootNode, type TerminalContext } from "./terminal-fs";
import { lineText } from "./terminal-output";
import {
  isWipeCommand,
  PANIC_LINES,
  removalDelay,
  rm,
  WIPE_STEPS,
  WIPE_TOTAL_MS,
} from "./terminal-rm";

const ctx: TerminalContext = {
  windows: [{ id: "terminal", description: "Type commands" }],
  pages: [{ name: "now", path: "/now", description: "what I am up to" }],
  posts: [
    { slug: "hello-world", title: "Hello", date: "1 Jan", description: "a" },
    { slug: "turning-28", title: "Turning", date: "2 Feb", description: "b" },
  ],
  feeds: [{ name: "rss.xml", path: "/rss.xml", description: "feed" }],
  projects: [],
};
const root = buildFs(ctx);

const run = (args: string, cwd = "~", sudo = false, reducedMotion = false) =>
  rm(args.split(" ").filter(Boolean), {
    cwd,
    root,
    sudo,
    reducedMotion,
  });
const text = (args: string, cwd = "~", sudo = false) =>
  run(args, cwd, sudo).lines.map(lineText).join("\n");

describe("isWipeCommand", () => {
  const wipes = (args: string, cwd = "~") =>
    isWipeCommand(args.split(" ").filter(Boolean), cwd);

  it("matches the dangerous forms", () => {
    for (const args of [
      "-rf /",
      "-rf /*",
      "-rf ~",
      "-rf ~/",
      "-rf ~/*",
      "-rf /home/visitor",
      "-rf /home/visitor/*",
      "-rf .",
      "-fr /",
      "-Rf /",
      "-r -f /",
      "-f -r ~",
      "--recursive --force /",
      "-rf --no-preserve-root /",
      "-rfv /",
      "-rf * ",
      "-rf ./*",
    ]) {
      expect(wipes(args), args).toBe(true);
    }
  });

  it("needs both recursive and force", () => {
    expect(wipes("-r /")).toBe(false);
    expect(wipes("-f /")).toBe(false);
    expect(wipes("/")).toBe(false);
  });

  it("only counts . and * at the root of home", () => {
    expect(wipes("-rf .", "~/writing")).toBe(false);
    expect(wipes("-rf *", "~/writing")).toBe(false);
    expect(wipes("-rf /", "~/writing")).toBe(true);
  });

  it("leaves ordinary targets and parent paths alone", () => {
    expect(wipes("-rf writing")).toBe(false);
    expect(wipes("-rf ..")).toBe(false);
    expect(wipes("-rf ~/writing")).toBe(false);
    expect(wipes("-rf")).toBe(false);
  });
});

describe("rm with a wipe", () => {
  it("returns removed lines drawn from the filesystem and the steps", () => {
    const result = run("-rf /");
    const action = result.action;
    expect(action?.type).toBe("wipe");
    const removed = action?.removed.map(lineText) ?? [];
    expect(removed).toContain("removed 'writing/hello-world.md'");
    expect(removed).toContain("removed 'pages/now.md'");
    expect(removed).toContain("removed 'feeds/rss.xml'");
    expect(removed).toContain("removed directory 'writing'");
    expect(action?.steps).toBe(WIPE_STEPS);
    expect(action?.recovered.map(lineText)).toEqual([
      "Just kidding. Nothing was harmed.",
    ]);
    expect(result.lines).toEqual([]);
  });

  it("adds a little attitude for sudo", () => {
    const result = run("-rf /", "~", true);
    expect(result.action?.type).toBe("wipe");
    const out = result.lines.map(lineText).join("\n");
    expect(out).toContain("[sudo] password for visitor");
    expect(out).toContain("Permission granted");
  });

  it("gives a short text-only version under reduced motion", () => {
    const result = run("-rf /", "~", false, true);
    expect(result.action).toBeUndefined();
    const out = result.lines.map(lineText).join("\n");
    expect(out).toContain("removed 'writing/hello-world.md'");
    expect(out).toMatch(/and \d+ more/);
    expect(out).toContain("Restoring from backup... done.");
    expect(out).toContain("Just kidding. Nothing was harmed.");
    expect(result.lines.length).toBeLessThan(10);
  });

  it("keeps the sudo attitude under reduced motion too", () => {
    const out = rm(["-rf", "/"], {
      cwd: "~",
      root,
      sudo: true,
      reducedMotion: true,
    })
      .lines.map(lineText)
      .join("\n");
    expect(out).toContain("[sudo] password for visitor");
    expect(out).toContain("Just kidding");
  });

  it("copes with an empty tree", () => {
    const empty: RootNode = { type: "dir", name: "~", children: [] };
    const result = rm(["-rf", "/"], {
      cwd: "~",
      root: empty,
      sudo: false,
      reducedMotion: true,
    });
    expect(result.lines.map(lineText).join("\n")).not.toContain("more");
  });
});

describe("rm that does nothing", () => {
  it("asks for an operand", () => {
    expect(text("")).toContain("rm: missing operand");
    expect(text("-rf")).toContain("rm: missing operand");
  });

  it("refuses a post with a joke", () => {
    expect(text("hello-world.md")).toContain(
      "rm: cannot remove 'hello-world.md': those are staying"
    );
    expect(text("-rf writing")).toContain("those are staying");
    expect(text("-rf writing/turning-28.md")).toContain("those are staying");
  });

  it("refuses everything else with a permission error", () => {
    expect(text("pages/now.md")).toContain(
      "rm: cannot remove 'pages/now.md': Permission denied"
    );
    expect(text("-rf pages")).toContain(
      "rm: cannot remove 'pages': Permission denied"
    );
    expect(text("-f pages/now.md", "~", true)).toContain("Permission denied");
  });

  it("says a folder is a folder without -r", () => {
    expect(text("pages")).toContain(
      "rm: cannot remove 'pages': Is a directory"
    );
  });

  it("reports a missing file unless forced", () => {
    expect(text("nothing")).toContain(
      "rm: cannot remove 'nothing': No such file or directory"
    );
    expect(text("-f nothing")).toBe("");
  });

  it("explains the failsafe for home and the root without both flags", () => {
    expect(text("-r /")).toContain(
      "rm: it is dangerous to operate recursively on '/'"
    );
    expect(text("-r /")).toContain("--no-preserve-root");
    expect(text("-f /")).toContain("rm: cannot remove '/': Is a directory");
  });

  it("refuses . and .. by name", () => {
    expect(text("-r .")).toContain(
      "rm: refusing to remove '.' or '..' directory: skipping '.'"
    );
    expect(text("-rf ..")).toContain("skipping '..'");
    expect(text("-rf writing/.")).toContain("skipping 'writing/.'");
  });
});

describe("the sequence", () => {
  it("is named, ordered, timed data of about nine seconds", () => {
    expect(WIPE_STEPS.map((step) => step.name)).toEqual([
      "delete",
      "crumble",
      "panic",
      "restore",
      "recover",
    ]);
    expect(WIPE_TOTAL_MS).toBe(
      WIPE_STEPS.reduce((sum, step) => sum + step.durationMs, 0)
    );
    expect(WIPE_TOTAL_MS).toBeGreaterThanOrEqual(8000);
    expect(WIPE_TOTAL_MS).toBeLessThanOrEqual(10_000);
  });

  it("has original panic text", () => {
    expect(PANIC_LINES[0]).toBe(
      "Petrichor panic: not syncing: nothing left to render"
    );
  });

  it("spreads lines over a step and never goes below a floor", () => {
    expect(removalDelay(10, 1000)).toBe(100);
    expect(removalDelay(1000, 1000)).toBe(10);
    expect(removalDelay(0, 1000)).toBe(1000);
  });
});
