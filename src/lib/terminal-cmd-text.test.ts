import { describe, expect, it } from "vitest";
import { shell } from "../__mocks__/terminal-fixture";
import { lineText } from "./terminal-output";

describe("grep", () => {
  it("searches the posts, which is a search of the blog", () => {
    const sh = shell();
    expect(sh.text("grep -i dinosaur writing/*")).toBe(
      [
        "writing/hello-world.md:A first post about Dinosaurs.",
        "writing/turning-28.md:No dinosaur here, honest.",
      ].join("\n")
    );
    expect(sh.session.status).toBe(0);
  });

  it("matches case unless asked not to", () => {
    const sh = shell();
    expect(sh.text("grep dinosaur writing/*")).toBe(
      "writing/turning-28.md:No dinosaur here, honest."
    );
    expect(sh.text("grep zzz writing/*")).toBe("");
    expect(sh.session.status).toBe(1);
  });

  it("prints no file name for a single file, and numbers lines on request", () => {
    const sh = shell();
    expect(sh.text("grep -n line writing/hello-world.md")).toBe(
      "5:Second line.\n6:Third line."
    );
    expect(sh.text("grep -in FIRST writing/hello-world.md")).toBe(
      "4:A first post about Dinosaurs."
    );
  });

  it("counts, lists files and inverts", () => {
    const sh = shell();
    expect(sh.text("grep -c line writing/hello-world.md")).toBe("2");
    expect(sh.text("grep -ic dinosaur writing/*")).toBe(
      "writing/hello-world.md:1\nwriting/turning-28.md:1"
    );
    expect(sh.text("grep -il dinosaur writing/*")).toBe(
      "writing/hello-world.md\nwriting/turning-28.md"
    );
    expect(sh.text("grep -v line writing/hello-world.md")).toBe(
      "Hello world\n1 Jan 2026\n\nA first post about Dinosaurs."
    );
  });

  it("highlights each match in its own segment", () => {
    const [line] = shell().run("grep -i dinosaur writing/hello-world.md").lines;
    expect(line.map((part) => [part.text, part.style])).toEqual([
      ["A first post about ", undefined],
      ["Dinosaur", "key"],
      ["s.", undefined],
    ]);
    const [whole] = shell().run("grep -v xyz pages/now.md").lines;
    expect(lineText(whole)).toBe("now");
  });

  it("keeps a blank matching line whole", () => {
    expect(shell().run("grep -v x writing/hello-world.md").lines[2]).toEqual([
      { text: "" },
    ]);
  });

  it("searches folders with -r, with and without a path", () => {
    const sh = shell();
    expect(sh.text("grep -ri dinosaur writing")).toBe(
      "writing/hello-world.md:A first post about Dinosaurs.\nwriting/turning-28.md:No dinosaur here, honest."
    );
    expect(sh.text("grep -r 'about Dino' .")).toBe(
      "writing/hello-world.md:A first post about Dinosaurs."
    );
    sh.run("cd writing");
    expect(sh.text("grep -r honest")).toBe(
      "turning-28.md:No dinosaur here, honest."
    );
    sh.run("cd ..");
    expect(sh.text("grep -r honest writing/")).toBe(
      "writing/turning-28.md:No dinosaur here, honest."
    );
  });

  it("searches the notes the visitor wrote", () => {
    const sh = shell();
    sh.run("echo rain on the roof > notes/a");
    expect(sh.text("grep rain notes/a")).toBe("rain on the roof");
    expect(sh.text("grep -r rain notes")).toBe("notes/a:rain on the roof");
  });

  it("filters piped text", () => {
    expect(shell().text("ls pages | grep work")).toBe("work.md");
    expect(shell().text("ls pages | grep -c md")).toBe("2");
  });

  it("uses the text of a page, program or feed", () => {
    expect(shell().text("grep -i 'condensed' pages/work.md")).toBe(
      "the condensed cv"
    );
  });

  it("explains misuse and failures", () => {
    const sh = shell();
    expect(sh.text("grep")).toContain("Usage: grep");
    expect(sh.session.status).toBe(2);
    expect(sh.text("grep dino")).toContain("Usage: grep");
    expect(sh.text("grep '(' pages/now.md")).toBe(
      "grep: invalid regular expression: ("
    );
    expect(sh.text("grep x ghost")).toBe(
      "grep: ghost: No such file or directory"
    );
    expect(sh.session.status).toBe(2);
    expect(sh.text("grep x writing")).toBe("grep: writing: Is a directory");
    expect(shell({ loaded: false }).text("grep x writing/hello-world.md")).toBe(
      "grep: writing/hello-world.md: could not load the post text, try again"
    );
    expect(shell({ loaded: false }).text("grep -r x writing")).toBe(
      [
        "grep: writing/hello-world.md: could not load the post text, try again",
        "grep: writing/turning-28.md: could not load the post text, try again",
      ].join("\n")
    );
  });

  it("still prints the matches it found when another file is missing", () => {
    expect(shell().text("grep -i first writing/hello-world.md ghost")).toBe(
      "writing/hello-world.md:A first post about Dinosaurs.\ngrep: ghost: No such file or directory"
    );
  });

  it("names standard input in a file list", () => {
    expect(shell().text("echo hi | grep -l hi")).toBe("(standard input)");
  });

  it("lists nothing for -l when no line matches", () => {
    const sh = shell();
    expect(sh.text("echo hi | grep -l zzz")).toBe("");
    expect(sh.session.status).toBe(1);
  });

  it("highlights a match that runs to the end of the line", () => {
    const [line] = shell().run("echo hello | grep llo").lines;
    expect(line).toHaveLength(2);
    expect(shell().text("echo hello | grep llo")).toBe("hello");
  });

  it("keeps an empty line that -v lets through", () => {
    expect(shell().run("echo '' | grep -v zzz").lines).toHaveLength(1);
  });
});

describe("wc", () => {
  it("counts a file with all three numbers and its name", () => {
    expect(shell().text("wc writing/hello-world.md")).toBe(
      " 6 14 79 writing/hello-world.md"
    );
  });

  it("counts lines, words or bytes on request", () => {
    const sh = shell();
    expect(sh.text("wc -l writing/hello-world.md")).toBe(
      "6 writing/hello-world.md"
    );
    expect(sh.text("wc -w writing/hello-world.md")).toBe(
      "14 writing/hello-world.md"
    );
    expect(sh.text("wc -lw writing/hello-world.md")).toBe(
      " 6 14 writing/hello-world.md"
    );
    expect(sh.text("wc -c pages/now.md")).toBe("20 pages/now.md");
  });

  it("totals several files", () => {
    const rows = shell().text("wc -l writing/*").split("\n");
    expect(rows).toEqual([
      " 6 writing/hello-world.md",
      " 5 writing/turning-28.md",
      "11 total",
    ]);
  });

  it("counts piped text without a name", () => {
    expect(shell().text("ls writing | wc -l")).toBe("2");
    expect(shell().text("echo a b c | wc -w")).toBe("3");
  });

  it("explains misuse and failures", () => {
    const sh = shell();
    expect(sh.text("wc")).toContain("Usage: wc");
    expect(sh.text("wc ghost")).toBe("wc: ghost: No such file or directory");
    expect(sh.text("wc writing")).toBe("wc: writing: Is a directory");
  });
});

describe("head and tail", () => {
  it("print 10 lines by default, or the number asked for", () => {
    const sh = shell();
    expect(sh.text("head -n 2 writing/hello-world.md")).toBe(
      "Hello world\n1 Jan 2026"
    );
    expect(sh.text("head -n2 writing/hello-world.md")).toBe(
      "Hello world\n1 Jan 2026"
    );
    expect(sh.text("head -2 writing/hello-world.md")).toBe(
      "Hello world\n1 Jan 2026"
    );
    expect(sh.text("tail -n 1 writing/hello-world.md")).toBe("Third line.");
    expect(sh.text("tail -2 writing/hello-world.md")).toBe(
      "Second line.\nThird line."
    );
    expect(sh.text("head writing/hello-world.md").split("\n")).toHaveLength(6);
  });

  it("work on piped text", () => {
    const sh = shell();
    expect(sh.text("cat writing/hello-world.md | tail -n 1")).toBe(
      "Third line."
    );
    expect(sh.text("ls pages | head -n 1")).toBe("now.md");
  });

  it("head names a page or program with its description", () => {
    expect(shell().text("head now")).toBe("now\nwhat I am up to");
  });

  it("put a heading above each of several files", () => {
    expect(shell().text("head -n 1 writing/*")).toBe(
      "==> writing/hello-world.md <==\nHello world\n\n==> writing/turning-28.md <==\nTurning 28"
    );
  });

  it("explain misuse and failures", () => {
    const sh = shell();
    expect(sh.text("head")).toContain("Usage: head");
    expect(sh.text("tail")).toContain("Usage: tail");
    expect(sh.text("head -n x pages/now.md")).toBe(
      "head: invalid number of lines: 'x'"
    );
    expect(sh.text("head -n")).toBe("head: invalid number of lines: ''");
    expect(sh.text("head ghost")).toBe(
      "head: ghost: No such file or directory"
    );
    expect(sh.text("head writing")).toBe("head: writing: Is a directory");
  });
});

describe("sort and uniq", () => {
  it("sorts files and piped text", () => {
    const sh = shell();
    expect(sh.text("ls pages | sort -r")).toBe("work.md\nnow.md");
    expect(sh.text("echo b | sort")).toBe("b");
  });

  it("sorts numerically and drops repeats", () => {
    const sh = shell();
    sh.run("echo 10 > notes/n");
    sh.run("echo 9 >> notes/n");
    sh.run("echo 9 >> notes/n");
    expect(sh.text("sort notes/n")).toBe("10\n9\n9");
    expect(sh.text("sort -n notes/n")).toBe("9\n9\n10");
    expect(sh.text("sort -nu notes/n")).toBe("9\n10");
    expect(sh.text("sort -nr notes/n")).toBe("10\n9\n9");
  });

  it("collapses and counts repeats", () => {
    const sh = shell();
    sh.run("echo a > notes/r");
    sh.run("echo a >> notes/r");
    sh.run("echo b >> notes/r");
    expect(sh.text("uniq notes/r")).toBe("a\nb");
    expect(sh.text("uniq -c notes/r")).toBe("   2 a\n   1 b");
    expect(sh.text("cat notes/r | uniq")).toBe("a\nb");
  });

  it("explain misuse and failures", () => {
    const sh = shell();
    expect(sh.text("sort")).toContain("Usage: sort");
    expect(sh.text("uniq")).toContain("Usage: uniq");
    expect(sh.text("sort ghost")).toBe(
      "sort: ghost: No such file or directory"
    );
    expect(sh.text("uniq ghost")).toBe(
      "uniq: ghost: No such file or directory"
    );
  });
});

describe("cut", () => {
  it("picks fields by delimiter from files or piped text", () => {
    const sh = shell();
    sh.run("echo a:b:c > notes/f");
    expect(sh.text("cut -d : -f 2 notes/f")).toBe("b");
    expect(sh.text("cut -d: -f1,3 notes/f")).toBe("a:c");
    expect(sh.text("cut -f2 -d: notes/f")).toBe("b");
    expect(sh.text("cat notes/f | cut -d : -f 2-")).toBe("b:c");
  });

  it("defaults the delimiter to a tab, so a plain line comes out whole", () => {
    expect(shell().text("echo a b | cut -f 2")).toBe("a b");
  });

  it("explains misuse and failures", () => {
    const sh = shell();
    expect(sh.text("cut -d :")).toBe(
      "cut: you must specify a list of fields, as in -f 1,3"
    );
    expect(sh.text("cut -f x pages/now.md")).toBe(
      "cut: invalid field list: 'x'"
    );
    expect(sh.text("cut -d ab -f 1 pages/now.md")).toBe(
      "cut: the delimiter must be a single character"
    );
    expect(sh.text("cut -d : -f 1")).toContain("Usage: cut");
    expect(sh.text("cut -f")).toBe("cut: invalid field list: ''");
    expect(sh.text("cut -f 1 ghost")).toBe(
      "cut: ghost: No such file or directory"
    );
  });
});

describe("tr", () => {
  it("swaps and deletes characters in piped text", () => {
    const sh = shell();
    expect(sh.text("echo hello | tr a-z A-Z")).toBe("HELLO");
    expect(sh.text("echo hello | tr -d l")).toBe("heo");
    expect(sh.text("echo Hello | tr '[:upper:]' '[:lower:]'")).toBe("hello");
  });

  it("explains misuse", () => {
    const sh = shell();
    expect(sh.text("tr a")).toContain("Usage: tr");
    expect(sh.text("tr")).toContain("Usage: tr");
    expect(sh.text("tr -d")).toContain("Usage: tr");
    expect(sh.text("tr a b")).toBe(
      "tr: there is nothing to read, pipe some text in"
    );
    expect(sh.text("tr -d a")).toContain("nothing to read");
  });
});
