import { describe, expect, it } from "vitest";
import {
  type ExpandEnv,
  expandVariables,
  expandWords,
  globMatch,
} from "./terminal-expand";
import { parse } from "./terminal-parse";

const tree: Record<string, { name: string; dir: boolean }[]> = {
  "": [
    { name: "writing", dir: true },
    { name: "pages", dir: true },
    { name: "notes", dir: true },
    { name: "docs", dir: true },
  ],
  "writing/": [
    { name: "b.md", dir: false },
    { name: "a.md", dir: false },
    { name: ".hidden", dir: false },
  ],
  "pages/": [{ name: "now.md", dir: false }],
  "notes/": [],
  "~/": [{ name: "feeds", dir: true }],
  "/": [{ name: "writing", dir: true }],
  "../": [{ name: "pages", dir: true }],
  "docs/": [{ name: "sub", dir: true }],
  "docs/sub/": [{ name: "deep.md", dir: false }],
};

const env: ExpandEnv = {
  vars: { HOME: "/home/visitor", USER: "visitor", EMPTY: "", STAR: "*" },
  status: 3,
  list: (dir) => tree[dir.replace(/^\.\//, "")] ?? [],
};

function expand(input: string, override: Partial<ExpandEnv> = {}) {
  const result = parse(input, {});
  if (!result.ok) {
    throw new Error(result.error);
  }
  return expandWords(result.items[0].pipeline[0].words, {
    ...env,
    ...override,
  });
}

describe("expandVariables", () => {
  it("fills in plain and braced names", () => {
    expect(expandVariables(`$USER and \${USER}x`, env)).toBe(
      "visitor and visitorx"
    );
  });

  it("gives an empty string for an unset name", () => {
    expect(expandVariables(`a\${NOPE}b$NOPE.`, env)).toBe("ab.");
  });

  it("expands $? to the last status", () => {
    expect(expandVariables("code $?", env)).toBe("code 3");
  });

  it("leaves a lone dollar and an unclosed brace alone", () => {
    expect(expandVariables(`cost $ 5 $% \${USER`, env)).toBe(
      `cost $ 5 $% \${USER`
    );
    expect(expandVariables("end$", env)).toBe("end$");
  });

  it("does not read an inherited property as a variable", () => {
    expect(expandVariables("$constructor", env)).toBe("");
  });
});

describe("globMatch", () => {
  it("matches * and ? within one name", () => {
    expect(globMatch("*.md", "a.md")).toBe(true);
    expect(globMatch("*.md", "a.txt")).toBe(false);
    expect(globMatch("?.md", "a.md")).toBe(true);
    expect(globMatch("?.md", "ab.md")).toBe(false);
    expect(globMatch("a*b*c", "aXXbYYc")).toBe(true);
  });

  it("treats a backslash as making the next character literal", () => {
    expect(globMatch("a\\*", "a*")).toBe(true);
    expect(globMatch("a\\*", "ab")).toBe(false);
  });

  it("escapes characters that mean something to a regular expression", () => {
    expect(globMatch("a.b", "a.b")).toBe(true);
    expect(globMatch("a.b", "axb")).toBe(false);
    expect(globMatch("(x)+", "(x)+")).toBe(true);
  });
});

describe("expandWords", () => {
  it("expands variables and tildes", () => {
    expect(expand("echo $USER ~ ~/feeds x~")).toEqual([
      "echo",
      "visitor",
      "/home/visitor",
      "/home/visitor/feeds",
      "x~",
    ]);
  });

  it("keeps the tilde when there is no HOME", () => {
    expect(expand("echo ~/x", { vars: {} })).toEqual(["echo", "~/x"]);
  });

  it("does not expand ~user and keeps a quoted tilde", () => {
    expect(expand("echo ~root '~' \"~\"")).toEqual(["echo", "~root", "~", "~"]);
  });

  it("expands variables inside double quotes but not single quotes", () => {
    expect(expand(`echo "hi $USER" 'hi $USER' "a\\$USER"`)).toEqual([
      "echo",
      "hi visitor",
      "hi $USER",
      "a$USER",
    ]);
  });

  it("drops a bare empty variable but keeps a quoted one", () => {
    expect(expand("echo $EMPTY $NOPE")).toEqual(["echo"]);
    expect(expand(`echo "$EMPTY" ''`)).toEqual(["echo", "", ""]);
  });

  it("keeps glob characters in a variable's value from acting as a pattern", () => {
    expect(expand("ls a*$USER")).toEqual(["ls", "a*visitor"]);
    expect(expand("ls $?*")).toEqual(["ls", "3*"]);
  });

  it("expands a star over the current folder", () => {
    expect(expand("ls *")).toEqual(["ls", "docs", "notes", "pages", "writing"]);
  });

  it("expands a path with a folder part, sorted, hiding dotfiles", () => {
    expect(expand("ls writing/*")).toEqual([
      "ls",
      "writing/a.md",
      "writing/b.md",
    ]);
    expect(expand("ls writing/.*")).toEqual(["ls", "writing/.hidden"]);
  });

  it("expands a pattern in the middle of a path and only through folders", () => {
    expect(expand("ls */now.md")).toEqual(["ls", "pages/now.md"]);
    expect(expand("ls ?ages/*")).toEqual(["ls", "pages/now.md"]);
    expect(expand("ls docs/s*/deep.md")).toEqual(["ls", "docs/sub/deep.md"]);
  });

  it("starts from home, root, or the parent when asked", () => {
    expect(expand("ls ~/f*")).toEqual(["ls", "/home/visitor/feeds"]);
    expect(expand("ls /w*")).toEqual(["ls", "/writing"]);
    expect(expand("ls ../p*")).toEqual(["ls", "../pages"]);
    expect(expand("ls ./pages/*")).toEqual(["ls", "./pages/now.md"]);
  });

  it("keeps the word as typed when nothing matches", () => {
    expect(expand("ls zzz* writing/*.txt nope/*")).toEqual([
      "ls",
      "zzz*",
      "writing/*.txt",
      "nope/*",
    ]);
    expect(expand("ls notes/*")).toEqual(["ls", "notes/*"]);
  });

  it("does not glob quoted or escaped stars, or variable contents", () => {
    expect(expand(`ls "*" '*' \\* $STAR`)).toEqual(["ls", "*", "*", "*", "*"]);
    expect(expand(`ls "writing/*"`)).toEqual(["ls", "writing/*"]);
  });

  it("checks that a last literal part exists", () => {
    expect(expand("ls */missing.md")).toEqual(["ls", "*/missing.md"]);
  });

  it("leaves words alone that the caller wants literal", () => {
    const keepLiteral = new Set(["*", "~/*", "/*"]);
    expect(expand("rm -rf * ~/* /* pages/*", { keepLiteral })).toEqual([
      "rm",
      "-rf",
      "*",
      "~/*",
      "/*",
      "pages/now.md",
    ]);
  });
});
