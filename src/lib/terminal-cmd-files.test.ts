import { describe, expect, it } from "vitest";
import { shell } from "../__mocks__/terminal-fixture";
import { hangColumns } from "./terminal-output";

describe("cd", () => {
  it("goes into every folder the owner saw listed, with and without a slash", () => {
    for (const folder of ["writing", "pages", "programs", "feeds", "notes"]) {
      for (const form of [
        folder,
        `${folder}/`,
        `~/${folder}`,
        `~/${folder}/`,
      ]) {
        const sh = shell();
        const moved = sh.run(`cd ${form}`);
        expect(moved.lines).toEqual([]);
        expect(moved.cwd).toBe(`~/${folder}`);
        expect(sh.text("pwd")).toBe(`/home/visitor/${folder}`);
        expect(sh.run("cd ..").cwd).toBe("~");
      }
    }
  });

  it("lists what is there after each move", () => {
    const sh = shell();
    expect(sh.text("ls")).toBe("writing/  pages/  programs/  feeds/  notes/");
    sh.run("cd writing/");
    expect(sh.text("ls")).toBe("hello-world.md  turning-28.md");
    sh.run("cd ../programs");
    expect(sh.text("ls")).toBe("terminal  files  music");
    sh.run("cd ~/feeds");
    expect(sh.text("ls")).toBe("rss.xml  feed.json");
    sh.run("cd ../pages/");
    expect(sh.text("ls")).toBe("now.md  work.md");
  });

  it("reads / as home, so ls / works", () => {
    const sh = shell();
    expect(sh.text("ls /")).toBe("writing/  pages/  programs/  feeds/  notes/");
    expect(sh.run("cd /pages").cwd).toBe("~/pages");
    expect(sh.run("cd /").cwd).toBe("~");
  });

  it("changes folder with names, .., ~ and absolute paths", () => {
    expect(shell().run("cd Writing").cwd).toBe("~/writing");
    expect(shell().run("cd ./writing").cwd).toBe("~/writing");
    expect(shell({ cwd: "~/writing" }).run("cd ..").cwd).toBe("~");
    expect(shell({ cwd: "~/writing" }).run("cd").cwd).toBe("~");
    expect(shell({ cwd: "~/writing" }).run("cd ~").cwd).toBe("~");
    expect(shell({ cwd: "~/writing" }).run("cd ../pages").cwd).toBe("~/pages");
    expect(shell({ cwd: "~/writing" }).run("cd /home/visitor/feeds").cwd).toBe(
      "~/feeds"
    );
    expect(shell().run("cd ../..").cwd).toBe("~");
  });

  it("goes back with cd -, and prints where it went", () => {
    const sh = shell();
    expect(sh.text("cd -")).toBe("cd: OLDPWD not set");
    sh.run("cd writing");
    expect(sh.text("cd -")).toBe("/home/visitor");
    expect(sh.session.cwd).toBe("~");
    expect(sh.text("cd -")).toBe("/home/visitor/writing");
    expect(sh.session.cwd).toBe("~/writing");
    expect(sh.text("echo $OLDPWD")).toBe("/home/visitor");
  });

  it("keeps the real spelling of a folder the visitor made", () => {
    const sh = shell();
    sh.run("mkdir notes/Sub");
    expect(sh.run("cd notes/SUB").cwd).toBe("~/notes/Sub");
  });

  it("explains a failed cd and leaves the folder alone", () => {
    const sh = shell({ cwd: "~/writing" });
    expect(sh.text("cd nowhere")).toBe(
      "cd: no such file or directory: nowhere"
    );
    expect(sh.run("cd nowhere").cwd).toBe("~/writing");
    expect(sh.text("cd hello-world.md")).toBe(
      "cd: not a directory: hello-world.md"
    );
    expect(sh.text("cd a b")).toBe("cd: too many arguments");
    expect(sh.session.status).toBe(1);
  });

  it("fails cd - when the old folder is gone", () => {
    const sh = shell();
    sh.run("mkdir notes/gone");
    sh.run("cd notes/gone");
    sh.run("cd ..");
    sh.run("rm -r gone");
    expect(sh.text("cd -")).toBe("cd: no such file or directory: -");
  });
});

describe("pwd and ls", () => {
  it("prints the working directory", () => {
    expect(shell().text("pwd")).toBe("/home/visitor");
    expect(shell({ cwd: "~/writing" }).text("pwd")).toBe(
      "/home/visitor/writing"
    );
  });

  it("hangs wrapped ls -l rows under the name column", () => {
    const rows = shell().run("ls -l pages").lines;
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(hangColumns(row)).toBeGreaterThan(0);
    }
  });

  it("lists a path and with -l", () => {
    const sh = shell();
    expect(sh.text("ls pages")).toBe("now.md  work.md");
    expect(sh.text("ls programs")).toContain("terminal");
    expect(sh.text("ls feeds")).toContain("feed.json");
    expect(sh.text("ls -l pages")).toContain("-rw-r--r--");
    expect(sh.text("ls -al writing")).toContain("Hello world");
    expect(sh.text("ls -a pages")).toBe("now.md  work.md");
    expect(sh.text("ls writing/hello-world")).toBe("hello-world.md");
  });

  it("puts one name on each line with -1 and when piped", () => {
    const sh = shell();
    expect(sh.text("ls -1 pages")).toBe("now.md\nwork.md");
    expect(sh.text("ls pages | cat")).toBe("now.md\nwork.md");
    expect(sh.text("ls pages > notes/p")).toBe("");
  });

  it("lists several paths, folders under headings", () => {
    const sh = shell();
    expect(sh.text("ls pages feeds")).toBe(
      "pages:\nnow.md  work.md\n\nfeeds:\nrss.xml  feed.json\n"
    );
    expect(sh.text("ls pages/now.md feeds")).toBe(
      "now.md\n\nfeeds:\nrss.xml  feed.json\n"
    );
    expect(sh.text("ls pages/now.md pages/work.md")).toBe("now.md  work.md");
  });

  it("prints nothing for an empty notes folder, but shows it in home", () => {
    const sh = shell();
    expect(sh.run("ls notes").lines).toEqual([]);
    expect(sh.run("ls ~/notes").lines).toEqual([]);
    expect(sh.run("ls notes/").lines).toEqual([]);
    expect(sh.session.status).toBe(0);
    expect(sh.text("ls")).toContain("notes/");
    expect(sh.text("ls ~")).toContain("notes/");
    sh.run("echo hi > ~/notes/a.txt");
    expect(sh.text("ls ~/notes")).toBe("a.txt");
  });

  it("lists the files a glob matches", () => {
    expect(shell().text("ls writing/*")).toBe("hello-world.md  turning-28.md");
  });

  it("reports a missing path and fails with 2", () => {
    const sh = shell();
    expect(sh.text("ls nowhere")).toBe(
      "ls: cannot access 'nowhere': No such file or directory"
    );
    expect(sh.session.status).toBe(2);
    expect(sh.text("ls pages nowhere")).toContain("pages:");
    expect(sh.text("ls notes")).toBe("");
  });
});

describe("tree", () => {
  it("draws everything, a folder, or reports a missing path", () => {
    const sh = shell();
    expect(sh.text("tree")).toContain("├── writing/");
    expect(sh.text("tree")).toContain("5 directories, 9 files");
    expect(shell({ cwd: "~/writing" }).text("tree").split("\n")[0]).toBe(
      "~/writing"
    );
    expect(sh.text("tree pages").split("\n")[0]).toBe("pages");
    expect(sh.text("tree -a pages").split("\n")[0]).toBe("pages");
    expect(sh.text("tree nowhere")).toBe(
      "tree: nowhere: No such file or directory"
    );
  });
});

describe("cat", () => {
  it("prints a post as text, by path or bare name", () => {
    const sh = shell();
    const expected = [
      "Hello world",
      "1 Jan 2026",
      "",
      "A first post about Dinosaurs.",
      "Second line.",
      "Third line.",
    ].join("\n");
    expect(sh.text("cat writing/hello-world.md")).toBe(expected);
    expect(sh.text("cat writing/hello-world")).toBe(expected);
    expect(sh.text("cat hello-world")).toBe(expected);
    expect(shell({ cwd: "~/writing" }).text("cat hello-world.md")).toBe(
      expected
    );
  });

  it("opens a page, a feed or a program", () => {
    const sh = shell();
    expect(sh.run("cat now").action).toEqual({
      type: "navigate",
      path: "/now",
    });
    expect(sh.text("cat now")).toBe("Opening now...");
    expect(sh.run("cat pages/work.md").action).toEqual({
      type: "navigate",
      path: "/work",
    });
    expect(sh.run("cat rss.xml").action).toEqual({
      type: "open-url",
      path: "/rss.xml",
    });
    expect(sh.run("cat programs/music").action).toEqual({
      type: "open-window",
      id: "music",
    });
  });

  it("reads several files in a row", () => {
    const sh = shell();
    sh.run("echo one > notes/a");
    sh.run("echo two > notes/b");
    expect(sh.text("cat notes/a notes/b")).toBe("one\ntwo");
    expect(sh.text("cat notes/a ghost notes/b")).toBe(
      "one\ntwo\ncat: ghost: No such file or directory"
    );
  });

  it("passes piped text through when no file is named", () => {
    expect(shell().text("echo hi | cat")).toBe("hi");
  });

  it("explains a missing name, a folder, a missing argument and unloaded text", () => {
    const sh = shell();
    expect(sh.text("cat ghost")).toBe("cat: ghost: No such file or directory");
    expect(sh.text("cat writing")).toBe(
      "cat: writing: Is a directory, try ls writing"
    );
    expect(sh.text("cat")).toContain("Usage");
    expect(sh.session.status).toBe(2);
    expect(shell({ loaded: false }).text("cat writing/hello-world.md")).toBe(
      "cat: writing/hello-world.md: could not load the post text, try again"
    );
  });
});

describe("open", () => {
  it("navigates to a post or a page, and opens programs and feeds", () => {
    const sh = shell();
    expect(sh.run("open turning-28").action).toEqual({
      type: "navigate",
      path: "/blog/turning-28",
    });
    expect(sh.run("open now").action).toEqual({
      type: "navigate",
      path: "/now",
    });
    expect(sh.run("open hello-world.md").action).toEqual({
      type: "navigate",
      path: "/blog/hello-world",
    });
    expect(sh.run("open writing/hello-world").action).toEqual({
      type: "navigate",
      path: "/blog/hello-world",
    });
    expect(sh.run("open files").action).toEqual({
      type: "open-window",
      id: "files",
    });
    expect(sh.run("open programs/music").action).toEqual({
      type: "open-window",
      id: "music",
    });
    expect(sh.run("open rss.xml").action).toEqual({
      type: "open-url",
      path: "/rss.xml",
    });
    expect(shell({ cwd: "~/writing" }).run("open work").action).toEqual({
      type: "navigate",
      path: "/work",
    });
    expect(sh.text("open turning-28")).toBe("Opening Turning 28...");
  });

  it("explains a missing name, a folder, a note and a missing argument", () => {
    const sh = shell();
    expect(sh.text("open ghost")).toBe(
      "open: ghost: No such file or directory"
    );
    expect(sh.run("open ghost").action).toBeUndefined();
    expect(sh.text("open writing")).toBe(
      "open: writing: Is a directory, try ls writing"
    );
    sh.run("touch notes/a");
    expect(sh.text("open notes/a")).toBe(
      "open: notes/a: nothing to open it with, try cat notes/a"
    );
    expect(sh.text("open")).toContain("Usage");
  });
});

describe("mkdir and touch", () => {
  it("makes folders and files in notes", () => {
    const sh = shell();
    expect(sh.run("mkdir notes/a").lines).toEqual([]);
    expect(sh.run("touch notes/a/f.txt").lines).toEqual([]);
    expect(sh.text("ls notes/a")).toBe("f.txt");
    sh.run("cd notes");
    sh.run("mkdir b c");
    expect(sh.text("ls")).toBe("a/  b/  c/");
  });

  it("makes the folders in between with -p", () => {
    const sh = shell();
    expect(sh.text("mkdir notes/x/y")).toBe(
      "mkdir: cannot create directory 'notes/x/y': No such file or directory"
    );
    sh.run("mkdir -p notes/x/y");
    expect(sh.text("ls notes/x")).toBe("y/");
    expect(sh.text("mkdir -p notes/x")).toBe("");
  });

  it("says Permission denied outside notes", () => {
    const sh = shell();
    expect(sh.text("mkdir writing/new")).toBe(
      "mkdir: cannot create directory 'writing/new': Permission denied"
    );
    expect(sh.text("touch pages/new.md")).toBe(
      "touch: cannot touch 'pages/new.md': Permission denied"
    );
    expect(sh.text("touch ~/loose")).toBe(
      "touch: cannot touch '/home/visitor/loose': Permission denied"
    );
    expect(sh.session.status).toBe(1);
  });

  it("explains the other failures", () => {
    const sh = shell();
    expect(sh.text("mkdir writing")).toBe(
      "mkdir: cannot create directory 'writing': File exists"
    );
    expect(sh.text("mkdir")).toBe("mkdir: missing operand");
    expect(sh.text("touch")).toBe("touch: missing file operand");
    expect(sh.text("touch notes/no/f")).toBe(
      "touch: cannot touch 'notes/no/f': No such file or directory"
    );
  });
});

describe("rm", () => {
  it("removes a note, and a folder with -r", () => {
    const sh = shell();
    sh.run("mkdir -p notes/d/e");
    sh.run("touch notes/f notes/d/g");
    expect(sh.run("rm notes/f").lines).toEqual([]);
    expect(sh.text("ls notes")).toBe("d/");
    expect(sh.text("rm notes/d")).toBe(
      "rm: cannot remove 'notes/d': Is a directory"
    );
    expect(sh.run("rm -r notes/d").lines).toEqual([]);
    expect(sh.text("ls notes")).toBe("");
  });

  it("says nothing for a missing note with -f, and complains without it", () => {
    const sh = shell();
    expect(sh.text("rm notes/ghost")).toBe(
      "rm: cannot remove 'notes/ghost': No such file or directory"
    );
    expect(sh.text("rm -f notes/ghost")).toBe("");
    expect(sh.session.status).toBe(0);
  });

  it("will not remove notes itself, or the dot entries", () => {
    const sh = shell();
    expect(sh.text("rm -r notes")).toBe(
      "rm: cannot remove 'notes': Device or resource busy"
    );
    sh.run("cd notes");
    expect(sh.text("rm -r .")).toContain("refusing to remove '.' or '..'");
  });

  it("keeps the jokes for everything outside notes", () => {
    const sh = shell();
    expect(sh.text("rm pages/now.md")).toBe(
      "rm: cannot remove 'pages/now.md': Permission denied"
    );
    expect(sh.text("rm -rf writing")).toContain("those are staying");
    expect(sh.text("rm")).toBe("rm: missing operand");
  });

  it("handles a note and a protected file in one command", () => {
    const sh = shell();
    sh.run("touch notes/f");
    expect(sh.text("rm notes/f pages/now.md")).toBe(
      "rm: cannot remove 'pages/now.md': Permission denied"
    );
    expect(sh.text("ls notes")).toBe("");
  });

  it("shows the sudo lines, then does the real removal", () => {
    const sh = shell();
    sh.run("touch notes/f");
    expect(sh.text("sudo rm notes/f")).toContain("[sudo] password");
    expect(sh.text("ls notes")).toBe("");
    expect(sh.text("sudo rm pages/now.md")).toContain("Permission denied");
  });
});

describe("cp and mv", () => {
  it("copies a note, into a folder, and a folder with -r", () => {
    const sh = shell();
    sh.run("echo hi > notes/a");
    sh.run("mkdir notes/d");
    expect(sh.run("cp notes/a notes/b").lines).toEqual([]);
    expect(sh.text("cat notes/b")).toBe("hi");
    sh.run("cp notes/a notes/d");
    expect(sh.text("cat notes/d/a")).toBe("hi");
    sh.run("cp -r notes/d notes/e");
    expect(sh.text("cat notes/e/a")).toBe("hi");
  });

  it("copies a post's text into notes", () => {
    const sh = shell();
    sh.run("cp writing/hello-world.md notes/");
    expect(sh.text("head -n 1 notes/hello-world.md")).toBe("Hello world");
    sh.run("cp hello-world notes/copy.md");
    expect(sh.text("wc -l notes/copy.md")).toContain("6");
  });

  it("copies several files into a folder", () => {
    const sh = shell();
    sh.run("mkdir notes/posts");
    sh.run("cp writing/* notes/posts");
    expect(sh.text("ls notes/posts")).toBe("hello-world.md  turning-28.md");
  });

  it("moves and renames a note", () => {
    const sh = shell();
    sh.run("echo hi > notes/a");
    sh.run("mkdir notes/d");
    expect(sh.run("mv notes/a notes/b").lines).toEqual([]);
    expect(sh.text("ls notes")).toBe("d/  b");
    sh.run("mv notes/b notes/d");
    expect(sh.text("cat notes/d/b")).toBe("hi");
    sh.run("touch notes/x notes/y");
    sh.run("mv notes/x notes/y notes/d");
    expect(sh.text("ls notes/d")).toBe("b  x  y");
  });

  it("explains the failures", () => {
    const sh = shell();
    sh.run("touch notes/a notes/b");
    sh.run("mkdir notes/d");
    expect(sh.text("cp")).toBe("cp: missing file operand");
    expect(sh.text("mv notes/a")).toBe(
      "mv: missing destination file operand after 'notes/a'"
    );
    expect(sh.text("cp ghost notes/z")).toBe(
      "cp: cannot stat 'ghost': No such file or directory"
    );
    expect(sh.text("mv ghost notes/z")).toBe(
      "mv: cannot stat 'ghost': No such file or directory"
    );
    expect(sh.text("cp notes/a notes/b notes/zz")).toBe(
      "cp: target 'notes/zz' is not a directory"
    );
    expect(sh.text("cp notes/d notes/e")).toBe(
      "cp: -r not specified; omitting directory 'notes/d'"
    );
    expect(sh.text("cp -r notes/d notes/d/inside")).toBe(
      "cp: cannot copy a directory, 'notes/d', into itself, 'notes/d/inside'"
    );
    expect(sh.text("mv notes/d notes/d/inside")).toBe(
      "mv: cannot move 'notes/d' to a subdirectory of itself, 'notes/d/inside'"
    );
    expect(sh.text("cp notes/a writing/a")).toBe(
      "cp: cannot create regular file 'writing/a': Permission denied"
    );
    expect(sh.text("mv pages/now.md notes/")).toBe(
      "mv: cannot move 'pages/now.md' to 'notes/': Permission denied"
    );
    expect(sh.text("mv notes/a pages/a")).toBe(
      "mv: cannot move 'notes/a' to 'pages/a': Permission denied"
    );
  });

  it("will not read a post whose text has not loaded", () => {
    const sh = shell({ loaded: false });
    expect(sh.text("cp writing/hello-world.md notes/h")).toBe(
      "cp: cannot read 'writing/hello-world.md': could not load the post text, try again"
    );
  });
});

describe("find", () => {
  it("walks a folder and matches names", () => {
    const sh = shell();
    expect(sh.text("find writing")).toBe(
      "writing\nwriting/hello-world.md\nwriting/turning-28.md"
    );
    expect(sh.text("find . -name '*.md'")).toContain("./pages/now.md");
    expect(sh.text("find -name 'now*'")).toBe("./pages/now.md");
    expect(sh.text("find writing -name '*-28.md' -type f")).toBe(
      "writing/turning-28.md"
    );
    expect(sh.text("find . -type d")).toContain("./writing");
    expect(sh.text("find . -type d")).not.toContain("now.md");
    expect(sh.text("find writing/")).toContain("writing/hello-world.md");
  });

  it("finds notes the visitor made", () => {
    const sh = shell();
    sh.run("touch notes/idea.txt");
    expect(sh.text("find notes -name '*.txt'")).toBe("notes/idea.txt");
  });

  it("explains a missing path and a bad predicate", () => {
    const sh = shell();
    expect(sh.text("find nowhere")).toBe(
      "find: 'nowhere': No such file or directory"
    );
    expect(sh.text("find . -size 3")).toBe("find: unknown predicate '-size'");
    expect(sh.text("find . -name")).toBe("find: missing argument to '-name'");
  });
});
