import { describe, expect, it } from "vitest";
import { complete, optionsLine } from "./terminal-complete";
import { buildFs, type TerminalContext } from "./terminal-fs";

const ctx: TerminalContext = {
  windows: [
    { id: "terminal", description: "Type commands to find your way round" },
    { id: "music", description: "Quiet synth loops, off until you ask" },
  ],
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

describe("complete over the shell grammar", () => {
  const scope = {
    vars: { HOME: "/home/visitor", HOSTNAME: "petrichor", USER: "visitor" },
    aliases: { ll: "ls -l", gone: "" },
  };

  it("completes every file command's paths", () => {
    for (const command of ["mkdir", "touch", "rm", "cp", "mv", "wc", "tail"]) {
      expect(complete(`${command} wr`, "~", root, scope).value).toBe(
        `${command} writing/`
      );
    }
    expect(complete("cd ~/fe", "~", root).value).toBe("cd ~/feeds/");
    expect(complete("ls /home/visitor/wr", "~", root).value).toBe(
      "ls /home/visitor/writing/"
    );
  });

  it("offers aliases in command position, and follows them", () => {
    expect(complete("l", "~", root, scope).options).toEqual(["ls", "ll"]);
    expect(complete("ll wr", "~", root, scope).value).toBe("ll writing/");
    expect(complete("gone wr", "~", root, scope).value).toBe("gone wr");
  });

  it("starts again after a separator", () => {
    expect(complete("ls; cle", "~", root).value).toBe("ls; clear ");
    expect(complete("cat x | gre", "~", root).value).toBe("cat x | grep ");
    expect(complete("ls && cd wr", "~", root).value).toBe("ls && cd writing/");
    expect(complete("ls || ", "~", root).options).toContain("help");
  });

  it("completes the target of a redirect, even for a command with no paths", () => {
    expect(complete("echo hi > no", "~", root).value).toBe("echo hi > notes/");
    expect(complete("echo hi >> ", "~", root).options).toContain("notes/");
    expect(complete("echo hi >> notes/", "~", root).options).toEqual([]);
    expect(complete("ls > out wr", "~", root).value).toBe("ls > out writing/");
  });

  it("completes variable names", () => {
    expect(complete("echo $US", "~", root, scope).value).toBe("echo $USER");
    expect(complete("echo $HO", "~", root, scope).options).toEqual([
      "$HOME",
      "$HOSTNAME",
    ]);
    expect(complete("echo ${US", "~", root, scope).value).toBe(`echo \${USER}`);
    expect(complete("echo $", "~", root, scope).options).toHaveLength(3);
    expect(complete("echo '$US", "~", root, scope).value).toBe("echo '$US");
    expect(complete("echo $NOPE", "~", root, scope).options).toEqual([]);
    expect(complete("echo $US", "~", root).value).toBe("echo $US");
  });

  it("completes variable names for export, unset and printenv", () => {
    expect(complete("export US", "~", root, scope).value).toBe("export USER");
    expect(complete("unset HOM", "~", root, scope).value).toBe("unset HOME");
    expect(complete("printenv HOS", "~", root, scope).value).toBe(
      "printenv HOSTNAME"
    );
  });

  it("completes man, which, type and unalias", () => {
    expect(complete("man gre", "~", root, scope).value).toBe("man grep");
    expect(complete("which l", "~", root, scope).options).toEqual(["ls", "ll"]);
    expect(complete("type ll", "~", root, scope).value).toBe("type ll");
    expect(complete("man ll", "~", root, scope).options).toEqual([]);
    expect(complete("unalias l", "~", root, scope).value).toBe("unalias ll");
  });

  it("keeps the pattern of grep, flags and the -name value to the person", () => {
    expect(complete("grep wr", "~", root).value).toBe("grep wr");
    expect(complete("grep -i foo wr", "~", root).value).toBe(
      "grep -i foo writing/"
    );
    expect(complete("grep -", "~", root).options).toEqual([]);
    expect(complete("ls -", "~", root).options).toEqual([]);
    expect(complete("find -name wr", "~", root).value).toBe("find -name wr");
    expect(complete("find wr", "~", root).value).toBe("find writing/");
  });

  it("escapes spaces and quotes it was given", () => {
    const spaced = buildFs(ctx);
    spaced.children[4].children.push({
      type: "file",
      name: "my note.md",
      kind: "note",
      title: "",
      date: "",
      info: "",
    });
    expect(complete("cat notes/my", "~", spaced).value).toBe(
      "cat notes/my\\ note.md"
    );
    expect(complete("cat 'notes/my", "~", spaced).value).toBe(
      "cat 'notes/my note.md'"
    );
    expect(complete('cat "notes/my', "~", spaced).value).toBe(
      'cat "notes/my note.md"'
    );
    expect(complete('cat "notes/my\\"x', "~", spaced).value).toBe(
      'cat "notes/my\\"x'
    );
    expect(complete("cat notes/my\\ ", "~", spaced).value).toBe(
      "cat notes/my\\ note.md"
    );
    expect(complete("cat \\not", "~", spaced).value).toBe("cat notes/");
  });

  it("treats a backslash in single quotes, or at the very end, as plain text", () => {
    expect(complete("cat 'a\\x", "~", root).value).toBe("cat 'a\\x");
    expect(complete('cat "a\\', "~", root).value).toBe('cat "a\\');
    expect(complete("cat a\\", "~", root).value).toBe("cat a\\");
  });

  it("handles a quote that opens or closes mid-word", () => {
    expect(complete("cat wri'ting/tur", "~", root).value).toBe(
      "cat 'writing/turning-28.md'"
    );
    expect(complete("cat 'writing/' tur", "~", root).value).toBe(
      "cat 'writing/' turning-28.md"
    );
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
