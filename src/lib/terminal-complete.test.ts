import { describe, expect, it } from "vitest";
import { complete, optionsLine } from "./terminal-complete";
import { buildFs, type TerminalContext } from "./terminal-fs";

const ctx: TerminalContext = {
  windows: ["terminal", "music"],
  pages: [{ name: "now", path: "/now", description: "what I am up to" }],
  posts: [
    { slug: "hello-world", title: "Hello", date: "1 Jan", description: "a" },
    { slug: "hello-again", title: "Again", date: "2 Jan", description: "b" },
    { slug: "turning-28", title: "Turning", date: "3 Jan", description: "c" },
  ],
  feeds: [{ name: "rss.xml", path: "/rss.xml", description: "feed" }],
  projects: [],
};
const root = buildFs(ctx);

describe("complete commands", () => {
  it("does nothing for an empty line", () => {
    expect(complete("  ", "~", root)).toEqual({ value: "  ", options: [] });
  });

  it("finishes a unique command and adds a space", () => {
    expect(complete("cle", "~", root)).toEqual({
      value: "clear ",
      options: [],
    });
    expect(complete("fet", "~", root).value).toBe("fetch ");
  });

  it("extends to the common prefix and offers the rest", () => {
    const result = complete("he", "~", root);
    expect(result.value).toBe("he");
    expect(result.options).toEqual(["head", "help"]);
  });

  it("offers nothing for an unknown start", () => {
    expect(complete("zzz", "~", root)).toEqual({ value: "zzz", options: [] });
  });
});

describe("complete arguments", () => {
  it("completes folders for cd and skips files", () => {
    expect(complete("cd wr", "~", root).value).toBe("cd writing/");
    expect(complete("cd ", "~", root).options).toEqual([
      "writing/",
      "pages/",
      "programs/",
      "feeds/",
      "notes/",
    ]);
    expect(complete("cd writing/h", "~", root).options).toEqual([]);
  });

  it("completes inside a folder and keeps the typed folder part", () => {
    expect(complete("ls writing/turn", "~", root).value).toBe(
      "ls writing/turning-28.md"
    );
    const both = complete("cat writing/hello-", "~", root);
    expect(both.value).toBe("cat writing/hello-");
    expect(both.options).toEqual(["hello-world.md", "hello-again.md"]);
  });

  it("finds a bare name in any folder for open, cat and head", () => {
    expect(complete("open mus", "~", root).value).toBe("open music");
    expect(complete("head turn", "~/pages", root).value).toBe(
      "head turning-28.md"
    );
    expect(complete("ls inv", "~", root).value).toBe("ls inv");
  });

  it("lists a folder's contents without duplicates", () => {
    const result = complete("open ", "~/programs", root);
    expect(result.options.filter((name) => name === "terminal")).toHaveLength(
      1
    );
  });

  it("completes sound and man arguments", () => {
    expect(complete("sound of", "~", root).value).toBe("sound off");
    expect(complete("sound ", "~", root).options).toEqual(["on", "off"]);
    expect(complete("man cow", "~", root).value).toBe("man cowsay");
    expect(complete("help ra", "~", root).value).toBe("help rain");
  });

  it("completes petal subcommands once, then leaves the name alone", () => {
    expect(complete("petal ins", "~", root).value).toBe("petal install ");
    expect(complete("petal ", "~", root).options).toEqual([
      "install",
      "list",
      "search",
      "update",
    ]);
    expect(complete("petal install ", "~", root)).toEqual({
      value: "petal install ",
      options: [],
    });
    expect(complete("petal install no", "~", root).options).toEqual([]);
  });

  it("completes the hidden words and pet's one argument", () => {
    expect(complete("mi", "~", root).value).toBe("mico ");
    expect(complete("cou", "~", root).value).toBe("couch ");
    expect(complete("pet m", "~", root).value).toBe("pet mico");
    expect(complete("pet ", "~", root).value).toBe("pet mico");
    expect(complete("pet x", "~", root).value).toBe("pet x");
    expect(complete("pet mico ", "~", root).value).toBe("pet mico ");
  });

  it("does not guess for other commands or a missing folder", () => {
    expect(complete("echo he", "~", root)).toEqual({
      value: "echo he",
      options: [],
    });
    expect(complete("ls nowhere/x", "~", root)).toEqual({
      value: "ls nowhere/x",
      options: [],
    });
  });
});

describe("optionsLine", () => {
  it("joins options with two spaces and styles folders", () => {
    expect(optionsLine(["writing/", "now.md"])).toEqual([
      { text: "writing/", style: "dir" },
      { text: "  " },
      { text: "now.md" },
    ]);
  });
});
