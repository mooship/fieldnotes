import { describe, expect, it } from "vitest";
import type { TerminalContext } from "./terminal-fs";
import { hangColumns, lineText } from "./terminal-output";
import { packageList, petal } from "./terminal-petal";

const ctx: TerminalContext = {
  windows: [
    { id: "terminal", description: "Type commands to find your way round" },
    { id: "music", description: "Quiet synth loops, off until you ask" },
  ],
  pages: [
    { name: "now", path: "/now", description: "what I am up to" },
    { name: "work", path: "/work", description: "the condensed cv" },
  ],
  posts: [
    { slug: "newest", title: "The newest", date: "2 Feb", description: "b" },
    { slug: "older", title: "Older", date: "1 Jan", description: "a" },
  ],
  feeds: [],
  projects: [
    {
      name: "mapcairn",
      url: "https://example.org/mapcairn",
      description: "Maps for the public.",
    },
  ],
};

const text = (args: string[], context = ctx) =>
  petal(args, context).lines.map(lineText).join("\n");

describe("packageList", () => {
  it("lists projects, then pages, then programs", () => {
    expect(packageList(ctx).map((pkg) => `${pkg.name}/${pkg.section}`)).toEqual(
      [
        "mapcairn/projects",
        "now/pages",
        "work/pages",
        "terminal/programs",
        "music/programs",
      ]
    );
  });
});

describe("petal list", () => {
  it("prints every package with its section and description", () => {
    const out = text(["list"]);
    expect(out).toContain("Listing... Done");
    expect(out).toContain("mapcairn/projects");
    expect(out).toContain("Maps for the public.");
    expect(out).toContain("now/pages");
    expect(out).toContain("what I am up to");
    expect(out).toContain("terminal/programs");
  });

  it("shows each program's own blurb and keeps the original casing", () => {
    const out = text(["list"]);
    expect(out).toContain("Type commands to find your way round");
    expect(out).toContain("Quiet synth loops, off until you ask");
    expect(out).not.toContain("a program that opens in its own window");
  });

  it("aligns the descriptions in one column", () => {
    const rows = text(["list"]).split("\n").slice(1);
    const columns = rows.map((row) =>
      /\/(projects|pages|programs)\s+/.exec(row)
    );
    const ends = columns.map(
      (match) => (match?.index ?? 0) + (match?.[0].length ?? 0)
    );
    expect(new Set(ends).size).toBe(1);
  });

  it("hangs wrapped rows under the description", () => {
    const rows = petal(["list"], ctx).lines.slice(1);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(hangColumns(row)).toBeGreaterThan(0);
    }
  });

  it("keeps a long description to one short line, cut at a word", () => {
    const long = `${"word ".repeat(30)}end`;
    const rows = text(["list"], {
      ...ctx,
      projects: [
        { name: "wordy", url: "https://example.org", description: long },
      ],
    }).split("\n");
    const row = rows.find((line) => line.startsWith("wordy")) ?? "";
    expect(row.endsWith("word...")).toBe(true);
    expect(row.length).toBeLessThan(80);
    expect(
      text(["search", "end"], {
        ...ctx,
        projects: [
          { name: "wordy", url: "https://example.org", description: long },
        ],
      })
    ).toContain("wordy");
  });

  it("cuts a description with no spaces where it ends", () => {
    const word = "w".repeat(80);
    const out = text(["list"], {
      ...ctx,
      projects: [
        { name: "one", url: "https://example.org", description: word },
      ],
    });
    expect(out).toContain(`${"w".repeat(42)}...`);
  });

  it("has no action", () => {
    expect(petal(["list"], ctx).action).toBeUndefined();
  });

  it("copes with a site that has no projects", () => {
    expect(text(["list"], { ...ctx, projects: [] })).not.toContain("projects");
  });
});

describe("petal install", () => {
  it("opens a known project in a new tab", () => {
    const result = petal(["install", "MapCairn"], ctx);
    expect(result.action).toEqual({
      type: "open-external",
      url: "https://example.org/mapcairn",
    });
    expect(result.lines.map(lineText).join("\n")).toContain(
      "Installing mapcairn"
    );
  });

  it("navigates to a known page", () => {
    expect(petal(["install", "now"], ctx).action).toEqual({
      type: "navigate",
      path: "/now",
    });
  });

  it("opens a known program", () => {
    expect(petal(["install", "music"], ctx).action).toEqual({
      type: "open-window",
      id: "music",
    });
  });

  it("refuses a name it does not know, including a web address", () => {
    const result = petal(["install", "https://evil.example"], ctx);
    expect(result.action).toBeUndefined();
    expect(text(["install", "https://evil.example"])).toContain(
      "E: Unable to locate package https://evil.example"
    );
  });

  it("asks for a name", () => {
    expect(text(["install"])).toContain("E: No package name given");
    expect(petal(["install"], ctx).action).toBeUndefined();
  });
});

describe("petal search", () => {
  it("matches names and descriptions, every word", () => {
    const out = text(["search", "maps", "public"]);
    expect(out).toContain("mapcairn/projects");
    expect(out).not.toContain("now/pages");
  });

  it("is case blind and matches the section", () => {
    expect(text(["search", "PROGRAMS"])).toContain("music/programs");
  });

  it("says when nothing matches", () => {
    expect(text(["search", "zzz"])).toContain("No packages match 'zzz'.");
  });

  it("needs a word", () => {
    expect(text(["search"])).toContain("Usage: petal search <word>");
  });
});

describe("petal update", () => {
  it("says everything is current and names the newest post", () => {
    const out = text(["update"]);
    expect(out).toContain("All packages are up to date.");
    expect(out).toContain("Latest writing: The newest");
    expect(out).toContain("/blog/newest");
  });

  it("skips the post line when there are no posts", () => {
    const out = text(["update"], { ...ctx, posts: [] });
    expect(out).toContain("All packages are up to date.");
    expect(out).not.toContain("Latest writing");
  });
});

describe("petal usage", () => {
  it("prints usage with no subcommand or an unknown one", () => {
    expect(text([])).toContain("Usage: petal list");
    expect(text(["remove", "x"])).toContain("petal: unknown command 'remove'");
  });
});
