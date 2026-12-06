import { describe, expect, it } from "vitest";
import {
  CHEATS,
  runCommand,
  type TerminalContext,
  type TerminalEnv,
  type TerminalSession,
} from "./terminal";
import { COMMANDS } from "./terminal-commands";
import { lineText, spokenText } from "./terminal-output";

const ctx: TerminalContext = {
  windows: ["terminal", "files", "music"],
  pages: [
    { name: "now", path: "/now", description: "what I am up to" },
    { name: "work", path: "/work", description: "the condensed cv" },
  ],
  posts: [
    {
      slug: "hello-world",
      title: "Hello world",
      date: "1 Jan 2026",
      description: "A first post",
    },
    {
      slug: "turning-28",
      title: "Turning 28",
      date: "2 Feb 2026",
      description: "A birthday",
    },
  ],
  feeds: [
    { name: "rss.xml", path: "/rss.xml", description: "an RSS feed" },
    { name: "feed.json", path: "/feed.json", description: "a JSON feed" },
  ],
  projects: [
    {
      name: "mapcairn",
      url: "https://example.org/mapcairn",
      description: "Maps for the public.",
    },
  ],
};

const env: TerminalEnv = {
  now: Date.UTC(2026, 11, 6, 9, 3, 7),
  startedAt: Date.UTC(2026, 11, 6, 9, 0, 0),
  reducedMotion: false,
  seed: 3,
  columns: 80,
};

const home: TerminalSession = { cwd: "~", history: [] };
const run = (
  input: string,
  session: TerminalSession = home,
  override: Partial<TerminalEnv> = {}
) => runCommand(input, ctx, session, { ...env, ...override });
const text = (input: string, session: TerminalSession = home) =>
  run(input, session).lines.map(lineText).join("\n");
const inWriting: TerminalSession = { cwd: "~/writing", history: [] };

describe("runCommand basics", () => {
  it("prints nothing for an empty line and keeps the folder", () => {
    expect(run("   ")).toEqual({ lines: [], cwd: "~" });
    expect(run("  ", inWriting).cwd).toBe("~/writing");
  });

  it("is case and whitespace tolerant for the command word", () => {
    expect(text("  HELP  ")).toBe(text("help"));
  });

  it("keeps the case of echoed text", () => {
    expect(text("echo Hello   There")).toBe("Hello There");
    expect(text("echo")).toBe("");
  });

  it("answers whoami and about", () => {
    expect(text("whoami")).toContain("Timothy Brits");
    expect(text("about")).toContain("Pretoria");
  });

  it("has a game cheat for every table entry", () => {
    for (const [phrase, reply] of Object.entries(CHEATS)) {
      expect(run(phrase).lines.map(lineText)).toEqual(reply);
    }
    expect(Object.keys(CHEATS).length).toBeGreaterThanOrEqual(10);
  });

  it("refuses sudo for anything but rm", () => {
    expect(text("sudo ls")).toContain("Nice try");
    expect(text("sudo")).toContain("Nice try");
  });

  it("starts the wipe for rm -rf / and its sudo form", () => {
    expect(run("rm -rf /").action?.type).toBe("wipe");
    const sudo = run("SUDO rm -rf /");
    expect(sudo.action?.type).toBe("wipe");
    expect(sudo.lines.map(lineText).join("\n")).toContain("[sudo] password");
  });

  it("only prints text under reduced motion", () => {
    const result = run("rm -rf /", home, { reducedMotion: true });
    expect(result.action).toBeUndefined();
    expect(result.lines.map(lineText).join("\n")).toContain("Just kidding");
  });

  it("keeps rm for anything else tame", () => {
    expect(text("rm pages/now.md")).toContain("Permission denied");
    expect(text("sudo rm hello-world.md")).toContain("those are staying");
  });
});

describe("unknown commands", () => {
  it("suggests the closest command", () => {
    expect(text("hlep")).toContain("command not found");
    expect(text("hlep")).toContain("Did you mean 'help'?");
  });

  it("falls back to help when nothing is close", () => {
    expect(text("frobnicate")).toContain("Try help.");
  });
});

describe("Mico", () => {
  it("answers from the injected date and the session history", () => {
    expect(text("mico")).toContain("about 7 years old");
    expect(text("MICO")).toContain("Pekingese");
    const pets: TerminalSession = {
      cwd: "~",
      history: ["pet mico", "pet mico"],
    };
    expect(text("pet mico", pets)).toContain("leans into it");
    expect(text("good  boy")).toContain("best");
  });

  it("stays out of help, man and typo suggestions", () => {
    for (const word of ["mico", "pet mico", "couch", "treat"]) {
      expect(text("help")).not.toContain(word);
    }
    expect(text("man mico")).toContain("No manual entry");
    expect(text("mic")).not.toContain("mico");
  });
});

describe("petal", () => {
  it("runs through the command table and passes the action on", () => {
    expect(text("petal list")).toContain("mapcairn/projects");
    expect(run("petal install now").action).toEqual({
      type: "navigate",
      path: "/now",
    });
    expect(text("petal")).toContain("Usage: petal");
  });

  it("is in help and man", () => {
    expect(text("help")).toContain("petal");
    expect(text("man petal")).toContain("petal list | install <name>");
  });
});

describe("help and man", () => {
  it("lists every command in groups", () => {
    const help = text("help");
    for (const command of COMMANDS) {
      expect(help).toContain(command.name);
    }
    expect(help).toContain("Move around");
    expect(help).toContain("Tab completes");
  });

  it("explains one command, by name or alias", () => {
    expect(text("man ls")).toContain("ls [-l] [path]");
    expect(text("MAN fetch")).toContain("neofetch");
    expect(text("man nothing")).toContain("No manual entry for nothing");
    expect(text("man")).toContain("What manual page");
  });
});

describe("information commands", () => {
  it("prints the banner with live numbers", () => {
    const banner = text("neofetch");
    expect(banner).toContain("Programs 3");
    expect(banner).toContain("Posts    2");
    expect(banner).toContain("3 min 7 s");
    expect(text("fetch")).toBe(banner);
  });

  it("uses the stacked banner on a narrow terminal", () => {
    const lines = run("neofetch", home, { columns: 30 }).lines;
    expect(lines).toHaveLength(18);
  });

  it("prints the date, uptime and history", () => {
    expect(text("date")).toBe("Sun 6 Dec 2026 09:03:07 UTC");
    expect(text("uptime")).toBe("up 3 min 7 s");
    const session = { cwd: "~", history: ["ls", "pwd"] };
    expect(text("history", session)).toBe("   1  ls\n   2  pwd");
  });

  it("picks a fortune from the seed", () => {
    expect(text("fortune")).toBe(run("fortune").lines.map(lineText).join("\n"));
    expect(text("fortune")).not.toBe("");
    const other = run("fortune", home, { seed: 4 }).lines.map(lineText);
    expect(other).not.toEqual(run("fortune").lines.map(lineText));
  });

  it("has the raindrop say what it is given, keeping case", () => {
    const lines = run("cowsay Hello Rain").lines;
    expect(lines.map(spokenText).join("")).toBe("Hello Rain");
    expect(run("cowsay").lines.map(spokenText).join("")).toBe("Mm, petrichor.");
  });
});

describe("rain", () => {
  it("animates with frames and a closing line", () => {
    const result = run("rain");
    expect(result.lines).toEqual([]);
    expect(result.action?.type).toBe("animate");
    if (result.action?.type === "animate") {
      expect(result.action.frames).toHaveLength(15);
      expect(result.action.intervalMs).toBe(200);
      expect(result.action.done.map(lineText)).toEqual(["The rain eases."]);
    }
  });

  it("is skipped with one line under reduced motion", () => {
    const result = run("rain", home, { reducedMotion: true });
    expect(result.action).toBeUndefined();
    expect(result.lines).toHaveLength(1);
    expect(lineText(result.lines[0])).toContain("less motion");
  });
});

describe("moving around", () => {
  it("prints the working directory", () => {
    expect(text("pwd")).toBe("/home/visitor");
    expect(text("pwd", inWriting)).toBe("/home/visitor/writing");
  });

  it("changes folder with names, .., ~ and absolute paths", () => {
    expect(run("cd writing").cwd).toBe("~/writing");
    expect(run("cd Writing").cwd).toBe("~/writing");
    expect(run("cd ..", inWriting).cwd).toBe("~");
    expect(run("cd", inWriting).cwd).toBe("~");
    expect(run("cd ~", inWriting).cwd).toBe("~");
    expect(run("cd /pages", inWriting).cwd).toBe("~/pages");
    expect(run("cd ../pages", inWriting).cwd).toBe("~/pages");
    expect(run("cd writing").lines).toEqual([]);
  });

  it("explains a failed cd and leaves the folder alone", () => {
    expect(text("cd nowhere", inWriting)).toContain(
      "No such file or directory"
    );
    expect(run("cd nowhere", inWriting).cwd).toBe("~/writing");
    expect(text("cd writing/hello-world")).toContain("Not a directory");
    expect(text("cd a b")).toContain("too many arguments");
  });

  it("lists the current folder, a path and with -l", () => {
    expect(text("ls")).toBe("writing/  pages/  programs/  feeds/");
    expect(text("ls", inWriting)).toBe("hello-world.md  turning-28.md");
    expect(text("ls pages")).toBe("now.md  work.md");
    expect(text("ls programs")).toContain("terminal");
    expect(text("ls feeds")).toContain("feed.json");
    expect(text("ls -l pages")).toContain("-rw-r--r--");
    expect(text("ls -al writing")).toContain("Hello world");
    expect(text("ls -a pages")).toBe("now.md  work.md");
    expect(text("ls writing/hello-world")).toBe("hello-world.md");
  });

  it("lists several paths with headings and reports missing ones", () => {
    expect(text("ls pages feeds")).toBe(
      "pages:\nnow.md  work.md\n\nfeeds:\nrss.xml  feed.json\n"
    );
    expect(text("ls nowhere")).toContain(
      "ls: cannot access 'nowhere': No such file or directory"
    );
  });

  it("draws a tree of everything, a folder, or a missing path", () => {
    expect(text("tree")).toContain("├── writing/");
    expect(text("tree")).toContain("4 directories, 9 files");
    expect(text("tree", inWriting).split("\n")[0]).toBe("~/writing");
    expect(text("tree pages").split("\n")[0]).toBe("pages");
    expect(text("tree nowhere")).toContain("No such file or directory");
  });

  it("prints a post's head and refuses a folder or a missing file", () => {
    expect(text("head hello-world")).toBe(
      "Hello world\n1 Jan 2026\nA first post"
    );
    expect(text("head now")).toBe("now\nwhat I am up to");
    expect(text("head turning-28.md", inWriting)).toContain("A birthday");
    expect(text("head writing")).toContain("Is a directory");
    expect(text("head ghost")).toContain("No such file or directory");
    expect(text("head")).toContain("Usage");
  });
});

describe("cat and open", () => {
  it("navigates to a post or a page", () => {
    expect(run("cat turning-28").action).toEqual({
      type: "navigate",
      path: "/blog/turning-28",
    });
    expect(run("open now").action).toEqual({ type: "navigate", path: "/now" });
    expect(run("open hello-world.md").action).toEqual({
      type: "navigate",
      path: "/blog/hello-world",
    });
    expect(run("cat writing/hello-world", home).action).toEqual({
      type: "navigate",
      path: "/blog/hello-world",
    });
    expect(run("cat work", inWriting).action).toEqual({
      type: "navigate",
      path: "/work",
    });
    expect(text("cat turning-28")).toBe("Opening Turning 28...");
  });

  it("opens a program window and a feed", () => {
    expect(run("open files").action).toEqual({
      type: "open-window",
      id: "files",
    });
    expect(run("open programs/music").action).toEqual({
      type: "open-window",
      id: "music",
    });
    expect(run("cat rss.xml").action).toEqual({
      type: "open-url",
      path: "/rss.xml",
    });
  });

  it("explains a missing name, a folder and a missing argument", () => {
    expect(text("open ghost")).toBe("open: ghost: No such file or directory");
    expect(text("cat ghost")).toBe("cat: ghost: No such file or directory");
    expect(text("cat writing")).toBe(
      "cat: writing: Is a directory, try ls writing"
    );
    expect(text("cat")).toContain("Usage");
    expect(text("open")).toContain("Usage");
    expect(run("open ghost").action).toBeUndefined();
  });
});

describe("system commands", () => {
  it("clears and toggles sound", () => {
    expect(run("clear").action).toEqual({ type: "clear" });
    expect(run("sound on").action).toEqual({ type: "sound", enabled: true });
    expect(run("sound OFF").action).toEqual({ type: "sound", enabled: false });
    expect(text("sound")).toContain("Usage");
    expect(text("sound loud")).toContain("Usage");
  });
});
