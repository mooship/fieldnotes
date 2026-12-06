import { describe, expect, it } from "vitest";
import {
  type Command,
  literalWord,
  type ParseResult,
  parse,
  type Word,
} from "./terminal-parse";

function ok(input: string, aliases: Record<string, string> = {}) {
  const result: ParseResult = parse(input, aliases);
  if (!result.ok) {
    throw new Error(result.error);
  }
  return result.items;
}

const failure = (input: string) => {
  const result = parse(input, {});
  return result.ok ? "" : result.error;
};

const words = (command: Command) => command.words.map(literalWord);
const first = (input: string) => ok(input)[0].pipeline[0];

describe("words", () => {
  it("splits on spaces and tabs", () => {
    expect(words(first("  ls   -l\tpages "))).toEqual(["ls", "-l", "pages"]);
  });

  it("returns nothing for an empty or comment-only line", () => {
    expect(ok("")).toEqual([]);
    expect(ok("   ")).toEqual([]);
    expect(ok("# nothing to see")).toEqual([]);
    expect(words(first("echo hi # a comment"))).toEqual(["echo", "hi"]);
  });

  it("keeps a hash inside a word", () => {
    expect(words(first("echo a#b"))).toEqual(["echo", "a#b"]);
  });

  it("joins quoted and bare pieces into one word", () => {
    expect(words(first(`echo a"b c"'d e'f`))).toEqual(["echo", "ab cd ef"]);
  });

  it("keeps an empty quoted word", () => {
    expect(first(`echo ""`).words).toHaveLength(2);
    expect(words(first(`echo ''`))).toEqual(["echo", ""]);
  });

  it("marks each piece with how it was quoted", () => {
    const [, word] = first(`echo a"b"'c'\\d`).words;
    expect(word.parts).toEqual([
      { text: "a", quote: "none" },
      { text: "b", quote: "double" },
      { text: "c", quote: "single" },
      { text: "d", quote: "single" },
    ]);
  });

  it("handles backslash escapes outside and inside double quotes", () => {
    expect(words(first("echo a\\ b"))).toEqual(["echo", "a b"]);
    expect(words(first(`echo "a \\" b \\\\ c \\$HOME \\x"`))).toEqual([
      "echo",
      'a " b \\ c $HOME \\x',
    ]);
  });

  it("keeps a dollar sign in double quotes for later expansion", () => {
    const [, word] = first(`echo "x $HOME"`).words;
    expect(word.parts).toEqual([{ text: "x $HOME", quote: "double" }]);
  });

  it("does not treat operators inside quotes as operators", () => {
    expect(words(first(`echo "a | b" 'c > d' e\\;f`))).toEqual([
      "echo",
      "a | b",
      "c > d",
      "e;f",
    ]);
  });
});

describe("errors", () => {
  it("reports an unterminated single quote", () => {
    expect(failure("echo 'oops")).toBe(
      "unexpected EOF while looking for matching `''"
    );
  });

  it("reports an unterminated double quote", () => {
    expect(failure('echo "oops')).toBe(
      "unexpected EOF while looking for matching `\"'"
    );
  });

  it("reports a trailing backslash", () => {
    expect(failure("echo oops\\")).toBe("unexpected EOF after a backslash");
  });

  it("reports a background ampersand", () => {
    expect(failure("sleep 1 &")).toBe(
      "syntax error near unexpected token `&' (background jobs are not supported)"
    );
  });

  it("reports an operator with nothing before it", () => {
    expect(failure("| wc")).toBe("syntax error near unexpected token `|'");
    expect(failure("; ls")).toBe("syntax error near unexpected token `;'");
    expect(failure("&& ls")).toBe("syntax error near unexpected token `&&'");
    expect(failure("ls ;; pwd")).toBe("syntax error near unexpected token `;'");
    expect(failure("ls | | wc")).toBe("syntax error near unexpected token `|'");
  });

  it("reports an operator that ends the line without a command", () => {
    expect(failure("ls &&")).toBe("syntax error: unexpected end of file");
    expect(failure("ls ||")).toBe("syntax error: unexpected end of file");
    expect(failure("ls |")).toBe("syntax error: unexpected end of file");
  });

  it("reports a redirect with no target", () => {
    expect(failure("echo hi >")).toBe(
      "syntax error near unexpected token `newline'"
    );
    expect(failure("echo hi > | wc")).toBe(
      "syntax error near unexpected token `|'"
    );
    expect(failure("echo hi >> ; ls")).toBe(
      "syntax error near unexpected token `;'"
    );
  });

  it("allows a redirect with no command, as a way to make an empty file", () => {
    const command = first("> file");
    expect(command.words).toEqual([]);
    expect(command.redirects).toHaveLength(1);
  });
});

describe("lists and pipelines", () => {
  it("splits on semicolons and the and/or operators", () => {
    const items = ok("a; b && c || d");
    expect(items.map((item) => item.connector)).toEqual([";", ";", "&&", "||"]);
    expect(items.map((item) => words(item.pipeline[0])[0])).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });

  it("allows a trailing semicolon", () => {
    expect(ok("ls;")).toHaveLength(1);
    expect(ok("ls ;  ")).toHaveLength(1);
  });

  it("splits a pipeline on bars", () => {
    const [item] = ok("ls | grep a | wc -l");
    expect(item.pipeline.map((command) => words(command))).toEqual([
      ["ls"],
      ["grep", "a"],
      ["wc", "-l"],
    ]);
  });

  it("does not split on || inside a pipeline bar", () => {
    const items = ok("a | b || c");
    expect(items).toHaveLength(2);
    expect(items[0].pipeline).toHaveLength(2);
  });
});

describe("redirects", () => {
  it("reads > and >> with their targets, spaced or attached", () => {
    expect(first("echo hi > out").redirects).toEqual([
      { op: ">", target: { parts: [{ text: "out", quote: "none" }] } },
    ]);
    expect(first("echo hi>>out").redirects[0].op).toBe(">>");
    expect(words(first("echo hi >out"))).toEqual(["echo", "hi"]);
  });

  it("keeps the redirect of a middle command", () => {
    const [item] = ok("echo hi > f | cat");
    expect(item.pipeline[0].redirects).toHaveLength(1);
    expect(item.pipeline[1].redirects).toEqual([]);
  });
});

describe("aliases", () => {
  it("replaces a command word with the alias, operators included", () => {
    const items = ok("ll pages", { ll: "ls -l | cat" });
    expect(items[0].pipeline.map((command) => words(command))).toEqual([
      ["ls", "-l"],
      ["cat", "pages"],
    ]);
  });

  it("only expands in command position and when unquoted", () => {
    expect(words(first("echo ll"))).toEqual(["echo", "ll"]);
    const items = ok("'ll' x; echo | ll", { ll: "ls" });
    expect(words(items[0].pipeline[0])).toEqual(["ll", "x"]);
    expect(words(items[1].pipeline[1])).toEqual(["ls"]);
  });

  it("does not expand an alias inside its own expansion", () => {
    expect(words(first("ls pages"))).toEqual(["ls", "pages"]);
    const items = ok("ls pages", { ls: "ls -l" });
    expect(words(items[0].pipeline[0])).toEqual(["ls", "-l", "pages"]);
  });

  it("follows a chain of aliases once each", () => {
    const items = ok("a", { a: "b", b: "c", c: "a" });
    expect(words(items[0].pipeline[0])).toEqual(["a"]);
  });

  it("reports an unterminated quote inside an alias", () => {
    expect(parse("x", { x: "echo 'oops" })).toEqual({
      ok: false,
      error: "unexpected EOF while looking for matching `''",
    });
  });

  it("reports an unterminated quote in an alias reached through another", () => {
    expect(parse("a", { a: "b", b: "echo 'oops" }).ok).toBe(false);
  });

  it("treats a backslash that ends an open double quote as unterminated", () => {
    expect(failure('echo "oops\\')).toContain("unexpected EOF");
  });

  it("lets an empty alias vanish and the next word be the command", () => {
    const items = ok("x y", { x: "", y: "pwd" });
    expect(words(items[0].pipeline[0])).toEqual(["pwd"]);
  });

  it("lets an alias end in a redirect that takes the next word", () => {
    const [command] = ok("save out", { save: "echo hi >" })[0].pipeline;
    expect(command.redirects).toHaveLength(1);
    expect(words(command)).toEqual(["echo", "hi"]);
  });

  it("does not expand a command word made of several pieces", () => {
    const items = ok(`l"l"`, { ll: "ls" });
    expect(words(items[0].pipeline[0])).toEqual(["ll"]);
  });

  it("ignores names that only look like object keys", () => {
    expect(words(first("constructor"))).toEqual(["constructor"]);
  });
});

describe("literalWord", () => {
  it("joins the text of every piece", () => {
    const word: Word = {
      parts: [
        { text: "a", quote: "none" },
        { text: "b", quote: "single" },
      ],
    };
    expect(literalWord(word)).toBe("ab");
  });
});
