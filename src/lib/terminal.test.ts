import { describe, expect, it, vi } from "vitest";
import { ctx, env, shell, texts } from "../__mocks__/terminal-fixture";
import {
  CHEATS,
  createSession,
  needsPostText,
  prepareLine,
  runCommand,
  runLine,
} from "./terminal";
import { MAX_HISTORY, MAX_LINE_LENGTH } from "./terminal-history";
import { lineText } from "./terminal-output";
import { MAX_FILE_SIZE } from "./terminal-vfs";

describe("runCommand basics", () => {
  it("prints nothing for an empty line and keeps the folder and status", () => {
    const sh = shell();
    sh.session.status = 4;
    expect(sh.run("   ")).toEqual({ lines: [], cwd: "~" });
    expect(sh.session.status).toBe(4);
    expect(shell({ cwd: "~/writing" }).run("  ").cwd).toBe("~/writing");
  });

  it("is case and whitespace tolerant for the command word", () => {
    const sh = shell();
    expect(sh.text("  HELP  ")).toBe(sh.text("help"));
  });

  it("keeps the case and spacing of quoted text, and collapses the rest", () => {
    const sh = shell();
    expect(sh.text("echo Hello   There")).toBe("Hello There");
    expect(sh.text(`echo "Hello   There"`)).toBe("Hello   There");
    expect(sh.text("echo")).toBe("");
  });

  it("has a game cheat for every table entry", () => {
    const sh = shell();
    for (const [phrase, reply] of Object.entries(CHEATS)) {
      expect(sh.run(phrase).lines.map(lineText)).toEqual(reply);
    }
    expect(Object.keys(CHEATS).length).toBeGreaterThanOrEqual(10);
  });

  it("answers cheats whatever the case and spacing", () => {
    expect(shell().text("  Rosebud ")).toContain("neighbours");
  });

  it("refuses sudo for anything but rm", () => {
    const sh = shell();
    expect(sh.text("sudo ls")).toContain("Nice try");
    expect(sh.text("sudo")).toContain("Nice try");
  });

  it("starts the wipe for rm -rf / and its sudo form", () => {
    const sh = shell();
    expect(sh.run("rm -rf /").action?.type).toBe("wipe");
    const sudo = sh.run("SUDO rm -rf /");
    expect(sudo.action?.type).toBe("wipe");
    expect(sudo.lines.map(lineText).join("\n")).toContain("[sudo] password");
  });

  it("starts the wipe for the star forms at home, which the shell must not expand", () => {
    for (const form of ["rm -rf *", "rm -rf ./*", "rm -rf ~/*", "rm -rf /*"]) {
      expect(shell().run(form).action?.type).toBe("wipe");
    }
    expect(shell({ cwd: "~/writing" }).run("rm -rf ~/*").action?.type).toBe(
      "wipe"
    );
  });

  it("does not wipe from inside a folder, where a star means that folder", () => {
    const sh = shell({ cwd: "~/writing" });
    const result = sh.run("rm -rf *");
    expect(result.action).toBeUndefined();
    expect(result.lines.map(lineText).join("\n")).toContain(
      "those are staying"
    );
  });

  it("only prints text under reduced motion", () => {
    const result = shell().run("rm -rf /", { reducedMotion: true });
    expect(result.action).toBeUndefined();
    expect(result.lines.map(lineText).join("\n")).toContain("Just kidding");
  });

  it("keeps rm for anything else tame", () => {
    const sh = shell();
    expect(sh.text("rm pages/now.md")).toContain("Permission denied");
    expect(sh.text("sudo rm hello-world.md")).toContain("those are staying");
    expect(sh.run("rm pages/now.md").lines.map(lineText)[0]).toBe(
      "rm: cannot remove 'pages/now.md': Permission denied"
    );
  });
});

describe("unknown commands", () => {
  it("suggests the closest command and fails with 127", () => {
    const sh = shell();
    expect(sh.text("hlep")).toContain("command not found");
    expect(sh.text("hlep")).toContain("Did you mean 'help'?");
    expect(sh.session.status).toBe(127);
  });

  it("falls back to help when nothing is close", () => {
    expect(shell().text("frobnicate")).toContain("Try help.");
  });

  it("does not treat inherited object keys as commands", () => {
    expect(shell().text("constructor")).toContain("command not found");
  });
});

describe("Mico", () => {
  it("answers from the injected date and the session history", () => {
    const sh = shell();
    expect(sh.text("mico")).toContain("about 7 years old");
    expect(sh.text("MICO")).toContain("Pekingese");
    const pets = shell({ history: ["pet mico", "pet mico"] });
    expect(pets.text("pet mico")).toContain("leans into it");
    expect(sh.text("good  boy")).toContain("best");
  });

  it("stays out of help, man and typo suggestions", () => {
    const sh = shell();
    for (const word of ["mico", "pet mico", "couch", "treat"]) {
      expect(sh.text("help")).not.toContain(word);
    }
    expect(sh.text("man mico")).toContain("No manual entry");
    expect(sh.text("mic")).not.toContain("mico");
  });
});

describe("petal", () => {
  it("runs through the command table and passes the action on", () => {
    const sh = shell();
    expect(sh.text("petal list")).toContain("mapcairn/projects");
    expect(sh.run("petal install now").action).toEqual({
      type: "navigate",
      path: "/now",
    });
    expect(sh.text("petal")).toContain("Usage: petal");
  });

  it("is in help and man", () => {
    const sh = shell();
    expect(sh.text("help")).toContain("petal");
    expect(sh.text("man petal")).toContain("petal list | install <name>");
  });
});

describe("syntax errors", () => {
  it("explains an unterminated quote like a shell and fails with 2", () => {
    const sh = shell();
    expect(sh.text("echo 'oops")).toBe(
      "psh: unexpected EOF while looking for matching `''"
    );
    expect(sh.session.status).toBe(2);
    expect(sh.text("echo hi |")).toContain("unexpected end of file");
  });

  it("runs nothing from a line that does not parse", () => {
    const sh = shell();
    sh.text("echo a; echo 'b");
    expect(sh.text("echo $?")).toBe("2");
  });

  it("does nothing for a comment", () => {
    const sh = shell();
    expect(sh.run("# just a thought").lines).toEqual([]);
  });
});

describe("lists, status and the chain operators", () => {
  it("runs commands one after another with a semicolon", () => {
    expect(shell().text("echo a; echo b")).toBe("a\nb");
  });

  it("stops an && chain at the first failure", () => {
    const sh = shell();
    expect(sh.text("cd nowhere && echo not-here")).toBe(
      "cd: no such file or directory: nowhere"
    );
    expect(sh.text("cd writing && echo here")).toBe("here");
  });

  it("runs the || branch only after a failure", () => {
    const sh = shell();
    expect(sh.text("cd nowhere || echo recovered")).toContain("recovered");
    expect(sh.text("echo fine || echo skipped")).toBe("fine");
  });

  it("combines && and || the way a shell does", () => {
    const sh = shell();
    expect(sh.text("cd nowhere && echo a || echo b")).toContain("b");
    expect(sh.text("echo a && cd nowhere || echo b")).toContain("b");
  });

  it("tracks the exit status in $?", () => {
    const sh = shell();
    expect(sh.text("echo $?")).toBe("0");
    sh.run("cd nowhere");
    expect(sh.session.status).toBe(1);
    expect(sh.text("echo $?")).toBe("1");
    sh.run("grep zzz pages/now.md");
    expect(sh.text("echo $?")).toBe("1");
    expect(sh.text("echo $?")).toBe("0");
  });

  it("gives a pipeline the status of its last command", () => {
    const sh = shell();
    sh.run("cd nowhere | echo ok");
    expect(sh.session.status).toBe(0);
    sh.run("echo ok | cd nowhere");
    expect(sh.session.status).toBe(1);
  });
});

describe("pipes", () => {
  it("feeds one command's output to the next", () => {
    const sh = shell();
    expect(sh.text("ls writing | wc -l")).toBe("2");
    expect(sh.text("ls pages | grep work")).toBe("work.md");
    expect(sh.text("cat writing/hello-world.md | head -n 2")).toBe(
      "Hello world\n1 Jan 2026"
    );
  });

  it("chains several pipes", () => {
    expect(
      shell().text(
        "cat writing/hello-world.md | grep line | sort -r | head -n 1"
      )
    ).toBe("Third line.");
  });

  it("passes empty output on as empty input", () => {
    expect(shell().text("echo -n | grep x | wc -l")).toBe("0");
  });

  it("shows the errors of a command in the middle", () => {
    expect(shell().text("cat ghost | wc -l")).toBe(
      "cat: ghost: No such file or directory\n0"
    );
  });

  it("keeps the action of a command in a pipeline", () => {
    expect(shell().run("cat now | wc -l").action).toEqual({
      type: "navigate",
      path: "/now",
    });
  });
});

describe("a first session", () => {
  it("searches, pipes and moves round as a visitor would", () => {
    const sh = shell();
    expect(sh.text("grep -i dinosaur writing/*")).toBe(
      "writing/hello-world.md:A first post about Dinosaurs.\nwriting/turning-28.md:No dinosaur here, honest."
    );
    expect(sh.text("cat writing/hello-world.md | head -n 3")).toBe(
      "Hello world\n1 Jan 2026\n"
    );
    expect(sh.run("cd writing/").cwd).toBe("~/writing");
    expect(sh.text("ls")).toBe("hello-world.md  turning-28.md");
    expect(sh.run("cd ~/feeds").cwd).toBe("~/feeds");
    expect(sh.text("cd -")).toBe("/home/visitor/writing");
    expect(sh.run("cd").cwd).toBe("~");
    expect(sh.run("cd programs").cwd).toBe("~/programs");
    expect(sh.text("cd nowhere/")).toBe(
      "cd: no such file or directory: nowhere/"
    );
    expect(sh.text("cd ~/nowhere")).toBe(
      "cd: no such file or directory: /home/visitor/nowhere"
    );
    expect(sh.session.cwd).toBe("~/programs");
  });
});

describe("size limits", () => {
  it("fails a redirect that would pass the file cap and keeps the old text", () => {
    const sh = shell();
    sh.run(`echo ${"x".repeat(1000)} > notes/f`);
    for (let i = 0; i < 20; i += 1) {
      sh.run("cat notes/f notes/f >> notes/f");
    }
    const result = sh.run("cat notes/f notes/f >> notes/f");
    expect(result.lines.map(lineText)).toEqual([
      "psh: notes/f: No space left on device",
    ]);
    expect(sh.session.status).toBe(1);
    const size = sh.text("cat notes/f").length;
    expect(size).toBeLessThanOrEqual(MAX_FILE_SIZE);
    expect(sh.text("cat notes/f").length).toBe(size);
  });

  it("cannot grow a file past the cap with a long loop under semicolons", () => {
    const sh = shell();
    sh.run("echo seed > notes/f");
    const loop = Array.from(
      { length: 100 },
      () => "cat notes/f notes/f >> notes/f"
    ).join("; ");
    const result = sh.run(loop);
    expect(result.lines.length).toBeGreaterThan(0);
    const size = sh.text("cat notes/f").length;
    expect(size).toBeLessThanOrEqual(MAX_FILE_SIZE);
    expect(size).toBeGreaterThan(MAX_FILE_SIZE / 2);
  });

  it("does not grow a file with cat f f > f, which empties it first as a shell does", () => {
    const sh = shell();
    sh.run("echo seed > notes/f");
    sh.run("cat notes/f notes/f > notes/f");
    expect(sh.text("cat notes/f")).toBe("");
  });

  it("refuses a line that is too long, in the runner and before it is recorded", () => {
    const sh = shell();
    const long = `echo ${"a".repeat(MAX_LINE_LENGTH)}`;
    const result = sh.run(long);
    expect(result.lines.map(lineText)).toEqual([
      `psh: line too long (the limit is ${MAX_LINE_LENGTH} characters)`,
    ]);
    expect(sh.session.status).toBe(2);
    expect(prepareLine(long, sh.session)).toEqual({
      line: long,
      expanded: false,
      error: `line too long (the limit is ${MAX_LINE_LENGTH} characters)`,
    });
    expect(sh.session.history).toEqual([]);
    expect(sh.run(`echo ${"a".repeat(100)}`).lines).toHaveLength(1);
  });

  it("refuses a history expansion that makes the line too long", () => {
    const { session } = shell({ history: ["a".repeat(MAX_LINE_LENGTH - 10)] });
    const result = prepareLine("!! !!", session);
    expect(result.error).toBe(
      `line too long (the limit is ${MAX_LINE_LENGTH} characters)`
    );
    expect(session.history).toHaveLength(1);
  });

  it("keeps only the newest history entries", () => {
    const { session } = shell();
    for (let i = 0; i < MAX_HISTORY + 5; i += 1) {
      prepareLine(`echo ${i}`, session);
    }
    expect(session.history).toHaveLength(MAX_HISTORY);
    expect(session.history[0]).toBe("echo 5");
    expect(session.history.at(-1)).toBe(`echo ${MAX_HISTORY + 4}`);
  });
});

describe("redirects", () => {
  it("writes output to a note and reads it back", () => {
    const sh = shell();
    expect(sh.run("echo hello > notes/a.txt").lines).toEqual([]);
    expect(sh.text("cat notes/a.txt")).toBe("hello");
    sh.run("echo again >> notes/a.txt");
    expect(sh.text("cat notes/a.txt")).toBe("hello\nagain");
    sh.run("echo fresh > notes/a.txt");
    expect(sh.text("cat notes/a.txt")).toBe("fresh");
  });

  it("redirects a pipeline's output and a listing", () => {
    const sh = shell();
    sh.run("ls pages | sort -r > notes/pages.txt");
    expect(sh.text("cat notes/pages.txt")).toBe("work.md\nnow.md");
    sh.run("ls writing > notes/posts.txt");
    expect(sh.text("cat notes/posts.txt")).toBe(
      "hello-world.md\nturning-28.md"
    );
  });

  it("makes an empty file with a redirect and no command, and with empty output", () => {
    const sh = shell();
    sh.run("> notes/empty");
    expect(sh.text("ls notes")).toBe("empty");
    sh.run("echo -n > notes/blank");
    expect(sh.text("cat notes/blank")).toBe("");
    expect(sh.text("wc -c notes/blank")).toBe("0 notes/blank");
  });

  it("still shows a command's errors when its output goes to a file", () => {
    const sh = shell();
    expect(sh.text("cat ghost > notes/e.txt")).toBe(
      "cat: ghost: No such file or directory"
    );
  });

  it("refuses to write outside notes, into a folder, or over an ambiguous name", () => {
    const sh = shell();
    expect(sh.text("echo x > writing/a.md")).toBe(
      "psh: writing/a.md: Permission denied"
    );
    expect(sh.session.status).toBe(1);
    expect(sh.text("echo x > notes")).toBe("psh: notes: Is a directory");
    expect(sh.text("echo x > notes/missing/a")).toBe(
      "psh: notes/missing/a: No such file or directory"
    );
    sh.run("touch notes/a notes/b");
    expect(sh.text("echo x > notes/*")).toBe(
      "psh: notes/*: ambiguous redirect"
    );
  });

  it("does not run the command when the redirect fails", () => {
    const sh = shell();
    expect(sh.run("rm -rf / > writing/x").action).toBeUndefined();
  });

  it("keeps the last of several redirects", () => {
    const sh = shell();
    sh.run("echo hi > notes/one > notes/two");
    expect(sh.text("cat notes/one")).toBe("");
    expect(sh.text("cat notes/two")).toBe("hi");
  });
});

describe("variables, quotes and expansion", () => {
  it("sets and reads a variable", () => {
    const sh = shell();
    expect(sh.run("greeting=hello").lines).toEqual([]);
    expect(sh.text("echo $greeting world")).toBe("hello world");
    expect(sh.text(`echo \${greeting}s`)).toBe("hellos");
  });

  it("sets several at once and keeps quoted spaces", () => {
    const sh = shell();
    sh.run(`A=1 B="two words"`);
    expect(sh.text(`echo $A "$B"`)).toBe("1 two words");
  });

  it("exports a variable", () => {
    const sh = shell();
    sh.run("export NAME=rain");
    expect(sh.text("echo $NAME")).toBe("rain");
    expect(sh.text("printenv NAME")).toBe("rain");
  });

  it("knows the built-in variables", () => {
    const sh = shell({ cwd: "~/writing" });
    expect(sh.text("echo $HOME $USER $HOSTNAME $SHELL")).toBe(
      "/home/visitor visitor petrichor /usr/bin/psh"
    );
    sh.run("cd ..");
    expect(sh.text("echo $PWD $OLDPWD")).toBe(
      "/home/visitor /home/visitor/writing"
    );
  });

  it("expands a tilde in an assignment and keeps a star literal", () => {
    const sh = shell();
    sh.run("here=~/notes");
    expect(sh.text("echo $here")).toBe("/home/visitor/notes");
    sh.run("pattern=*");
    expect(sh.text(`echo "$pattern"`)).toBe("*");
  });

  it("refuses an assignment that grows past the variable cap", () => {
    const sh = shell();
    sh.run(`a=${"x".repeat(1500)}`);
    expect(sh.text("a=$a$a$a")).toContain("variable too long");
    expect(sh.session.status).toBe(1);
    expect(sh.session.vars.a).toHaveLength(1500);
  });

  it("refuses an assignment past the total cap without throwing", () => {
    const sh = shell();
    sh.run(`a=${"x".repeat(3000)}`);
    let text = "";
    for (let index = 0; index < 8 && !text; index += 1) {
      text = sh.text(`v${index}=$a`);
    }
    expect(text).toContain("too many variables");
    expect(sh.session.status).toBe(1);
  });

  it("prints an empty line for an unset variable", () => {
    expect(shell().text("echo $NOPE")).toBe("");
  });

  it("does not treat a word that merely contains an equals sign as an assignment", () => {
    expect(shell().text("1x=2")).toContain("command not found");
    expect(shell().text(`'a=b'`)).toContain("command not found");
  });

  it("expands globs over the site", () => {
    const sh = shell();
    expect(sh.text("echo *")).toBe("feeds notes pages programs writing");
    expect(sh.text("echo writing/*")).toBe(
      "writing/hello-world.md writing/turning-28.md"
    );
    expect(sh.text("echo pages/n*")).toBe("pages/now.md");
    expect(sh.text("echo ~/pages/w?rk.md")).toBe("/home/visitor/pages/work.md");
    expect(sh.text("echo nothing*")).toBe("nothing*");
    expect(sh.text(`echo "*"`)).toBe("*");
  });

  it("runs a quoted command word", () => {
    expect(shell().text(`"echo" hi`)).toBe("hi");
  });

  it("uses an alias at the start of a command only", () => {
    const sh = shell();
    sh.run("alias ll='ls -1'");
    expect(sh.text("ll pages")).toBe("now.md\nwork.md");
    expect(sh.text("echo ll")).toBe("ll");
  });
});

describe("prepareLine", () => {
  it("records a line and passes it through", () => {
    const { session } = shell();
    expect(prepareLine("ls", session)).toEqual({ line: "ls", expanded: false });
    expect(session.history).toEqual(["ls"]);
  });

  it("does not record a blank line", () => {
    const { session } = shell();
    prepareLine("   ", session);
    expect(session.history).toEqual([]);
  });

  it("expands !! and records the expanded line", () => {
    const { session } = shell({ history: ["ls pages"] });
    expect(prepareLine("!!", session)).toEqual({
      line: "ls pages",
      expanded: true,
    });
    expect(session.history).toEqual(["ls pages", "ls pages"]);
    expect(prepareLine("!1", session).line).toBe("ls pages");
  });

  it("reports an event that does not exist and records nothing", () => {
    const { session } = shell();
    expect(prepareLine("!!", session)).toEqual({
      line: "!!",
      expanded: false,
      error: "!!: event not found",
    });
    expect(session.history).toEqual([]);
  });
});

describe("needsPostText", () => {
  const needs = (line: string, loaded = false) => {
    const { session } = shell({ loaded });
    return needsPostText(line, session);
  };

  it("is true for a command that reads posts, anywhere in the line", () => {
    for (const line of [
      "cat writing/hello-world.md",
      "ls | grep x",
      "echo a; head -n 2 x",
      "GREP -i x",
      "wc -l writing/*",
      "cp writing/hello-world.md notes",
    ]) {
      expect(needs(line)).toBe(true);
    }
  });

  it("is false for the rest, for a line that does not parse, and once loaded", () => {
    expect(needs("ls writing")).toBe(false);
    expect(needs("echo cat")).toBe(false);
    expect(needs("> notes/a")).toBe(false);
    expect(needs("cat 'oops")).toBe(false);
    expect(needs("cat x", true)).toBe(false);
  });

  it("sees through an alias", () => {
    const { session } = shell({ loaded: false });
    session.aliases.g = "grep -i";
    expect(needsPostText("g dinosaur writing/*", session)).toBe(true);
  });
});

describe("runLine", () => {
  it("loads the post text once, for the first line that needs it", async () => {
    const { session } = shell({ loaded: false });
    const load = vi.fn(() => Promise.resolve(texts));
    const first = await runLine(
      "grep -i dinosaur writing/*",
      ctx,
      session,
      env,
      load
    );
    expect(first.lines.map(lineText)).toEqual([
      "writing/hello-world.md:A first post about Dinosaurs.",
      "writing/turning-28.md:No dinosaur here, honest.",
    ]);
    await runLine("cat writing/turning-28.md", ctx, session, env, load);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("does not load anything for a line that does not need it", async () => {
    const { session } = shell({ loaded: false });
    const load = vi.fn(() => Promise.resolve(texts));
    await runLine("ls", ctx, session, env, load);
    expect(load).not.toHaveBeenCalled();
  });

  it("says so when the text cannot load, and tries again on the next line", async () => {
    const { session } = shell({ loaded: false });
    const load = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValue(texts);
    const failed = await runLine(
      "cat writing/hello-world.md",
      ctx,
      session,
      env,
      load
    );
    expect(failed.lines.map(lineText)).toEqual([
      "cat: writing/hello-world.md: could not load the post text, try again",
    ]);
    expect(session.status).toBe(1);
    const again = await runLine(
      "cat writing/hello-world.md",
      ctx,
      session,
      env,
      load
    );
    expect(again.lines.map(lineText)[0]).toBe("Hello world");
    expect(load).toHaveBeenCalledTimes(2);
  });
});

describe("createSession", () => {
  it("starts at home with empty history and no loaded text", () => {
    const session = createSession();
    expect(session.cwd).toBe("~");
    expect(session.texts).toBeUndefined();
    expect(runCommand("pwd", ctx, session, env).lines.map(lineText)).toEqual([
      "/home/visitor",
    ]);
  });
});
