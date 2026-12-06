import { describe, expect, it } from "vitest";
import { shell } from "../__mocks__/terminal-fixture";
import { COMMANDS } from "./terminal-commands";
import { lineText, spokenText } from "./terminal-output";

describe("help and man", () => {
  it("lists every command in groups", () => {
    const help = shell().text("help");
    for (const command of COMMANDS) {
      expect(help).toContain(command.name);
    }
    for (const group of ["Move around", "Files", "Text", "Shell"]) {
      expect(help).toContain(group);
    }
    expect(help).toContain("Tab completes");
  });

  it("points at the writable folder so it can be found", () => {
    expect(shell().text("help")).toContain("try: echo hi > ~/notes/a.txt");
  });

  it("explains one command, by name or alias", () => {
    const sh = shell();
    expect(sh.text("man ls")).toContain("ls [-l] [-1] [path...]");
    expect(sh.text("MAN fetch")).toContain("neofetch");
    expect(sh.text("man")).toContain("What manual page");
  });

  it("has a manual page for every command", () => {
    const sh = shell();
    for (const command of COMMANDS) {
      expect(sh.text(`man ${command.name}`)).toContain(command.usage);
    }
  });

  it("says when there is no manual, and fails", () => {
    const sh = shell();
    expect(sh.text("man nothing")).toBe("No manual entry for nothing");
    expect(sh.session.status).toBe(1);
  });
});

describe("information commands", () => {
  it("answers whoami and about", () => {
    const sh = shell();
    expect(sh.text("whoami")).toContain("Timothy Brits");
    expect(sh.text("about")).toContain("Pretoria");
  });

  it("prints the banner with live numbers", () => {
    const sh = shell();
    const banner = sh.text("neofetch");
    expect(banner).toContain("Programs 3");
    expect(banner).toContain("Posts    2");
    expect(banner).toContain("3 min 7 s");
    expect(sh.text("fetch")).toBe(banner);
  });

  it("uses the stacked banner on a narrow terminal", () => {
    expect(shell().run("neofetch", { columns: 30 }).lines).toHaveLength(18);
  });

  it("prints the date, uptime and history", () => {
    const sh = shell({ history: ["ls", "pwd"] });
    expect(sh.text("date")).toBe("Sun 6 Dec 2026 09:03:07 UTC");
    expect(sh.text("uptime")).toBe("up 3 min 7 s");
    expect(sh.text("history")).toBe("   1  ls\n   2  pwd");
  });

  it("picks a fortune from the seed", () => {
    const sh = shell();
    expect(sh.text("fortune")).not.toBe("");
    expect(sh.run("fortune", { seed: 4 }).lines.map(lineText)).not.toEqual(
      sh.run("fortune").lines.map(lineText)
    );
  });

  it("has the raindrop say what it is given, keeping case", () => {
    const sh = shell();
    expect(sh.run("cowsay Hello Rain").lines.map(spokenText).join("")).toBe(
      "Hello Rain"
    );
    expect(sh.run("cowsay").lines.map(spokenText).join("")).toBe(
      "Mm, petrichor."
    );
  });

  it("names the machine and the system", () => {
    const sh = shell();
    expect(sh.text("hostname")).toBe("petrichor");
    expect(sh.text("uname")).toBe("Petrichor");
    expect(sh.text("uname -s")).toBe("Petrichor");
    expect(sh.text("uname -n")).toBe("petrichor");
    expect(sh.text("uname -r")).toBe("6.4.2-drizzle");
    expect(sh.text("uname -m")).toBe("x86_64");
    expect(sh.text("uname -sr")).toBe("Petrichor 6.4.2-drizzle");
    expect(sh.text("uname -a")).toBe(
      "Petrichor petrichor 6.4.2-drizzle #1 SMP PREEMPT Sat Dec 5 2026 x86_64 Petrichor"
    );
  });

  it("answers a ping to this machine, and not to anywhere else", () => {
    const sh = shell();
    expect(sh.text("ping localhost")).toContain("3 packets received");
    expect(sh.text("ping petrichor")).toContain("icmp_seq=2");
    expect(sh.session.status).toBe(0);
    expect(sh.text("ping example.org")).toContain("100.0% packet loss");
    expect(sh.text("ping -c 1 example.org")).toContain("example.org");
    expect(sh.session.status).toBe(1);
    expect(sh.text("ping")).toContain("Usage: ping");
  });
});

describe("rain", () => {
  it("animates with frames and a closing line", () => {
    const result = shell().run("rain");
    expect(result.lines).toEqual([]);
    expect(result.action?.type).toBe("animate");
    if (result.action?.type === "animate") {
      expect(result.action.frames).toHaveLength(15);
      expect(result.action.intervalMs).toBe(200);
      expect(result.action.done.map(lineText)).toEqual(["The rain eases."]);
    }
  });

  it("is skipped with one line under reduced motion", () => {
    const result = shell().run("rain", { reducedMotion: true });
    expect(result.action).toBeUndefined();
    expect(lineText(result.lines[0])).toContain("less motion");
  });
});

describe("clear, exit and sound", () => {
  it("clears and toggles sound", () => {
    const sh = shell();
    expect(sh.run("clear").action).toEqual({ type: "clear" });
    expect(sh.run("sound on").action).toEqual({ type: "sound", enabled: true });
    expect(sh.run("sound OFF").action).toEqual({
      type: "sound",
      enabled: false,
    });
    expect(sh.text("sound")).toContain("Usage");
    expect(sh.text("sound loud")).toContain("Usage");
  });

  it("says logout and asks for the window to close", () => {
    const result = shell().run("exit");
    expect(result.lines.map(lineText)).toEqual(["logout"]);
    expect(result.action).toEqual({ type: "exit" });
  });
});

describe("aliases", () => {
  it("defines, lists, shows and removes aliases", () => {
    const sh = shell();
    expect(sh.text("alias")).toBe("");
    sh.run("alias ll='ls -l' la=ls");
    expect(sh.text("alias")).toBe("alias la='ls'\nalias ll='ls -l'");
    expect(sh.text("alias ll")).toBe("alias ll='ls -l'");
    expect(sh.run("unalias ll").lines).toEqual([]);
    expect(sh.text("alias")).toBe("alias la='ls'");
    sh.run("unalias -a");
    expect(sh.text("alias")).toBe("");
  });

  it("explains the failures", () => {
    const sh = shell();
    expect(sh.text("alias nothing")).toBe("alias: nothing: not found");
    expect(sh.text("alias 'a b=c'")).toBe("alias: a b=c: invalid alias name");
    expect(sh.text("unalias nothing")).toBe("unalias: nothing: not found");
    expect(sh.text("unalias")).toContain("usage: unalias");
  });

  it("uses an alias on the next line", () => {
    const sh = shell();
    sh.run("alias here=pwd");
    expect(sh.text("here")).toBe("/home/visitor");
  });
});

describe("variables", () => {
  it("refuses a variable past the cap with an error and a failing status", () => {
    const sh = shell();
    sh.run(`export BIG=${"x".repeat(1200)}`);
    expect(sh.text("export A=$BIG$BIG$BIG$BIG")).toContain(
      "export: A: variable too long"
    );
    expect(sh.session.vars.A).toBeUndefined();
    expect(sh.session.status).toBe(1);
  });

  it("lists, sets and clears variables", () => {
    const sh = shell();
    expect(sh.text("env")).toContain("HOME=/home/visitor");
    expect(sh.text("env")).toContain("USER=visitor");
    sh.run("export A=1 B");
    expect(sh.text("printenv A")).toBe("1");
    expect(sh.text("printenv B")).toBe("");
    expect(sh.session.status).toBe(0);
    expect(sh.text("export")).toContain('declare -x A="1"');
    sh.run("export A");
    expect(sh.text("printenv A")).toBe("1");
    sh.run("export A=2 B=3");
    expect(sh.text("printenv B")).toBe("3");
    expect(sh.text("printenv")).toContain("A=2");
    sh.run("unset A");
    expect(sh.text("printenv A")).toBe("");
    expect(sh.session.status).toBe(1);
  });

  it("explains the failures", () => {
    const sh = shell();
    expect(sh.text("export 1x=2")).toBe(
      "export: '1x=2': not a valid identifier"
    );
    expect(sh.text("unset 1x")).toBe("unset: '1x': not a valid identifier");
  });
});

describe("which and type", () => {
  it("tell programs, builtins and aliases apart", () => {
    const sh = shell();
    sh.run("alias ll='ls -l'");
    expect(sh.text("which ls")).toBe("/usr/bin/ls");
    expect(sh.text("which cd")).toBe("cd: shell built-in command");
    expect(sh.text("which ll")).toBe("alias ll='ls -l'");
    expect(sh.text("type ls")).toBe("ls is /usr/bin/ls");
    expect(sh.text("type cd")).toBe("cd is a shell builtin");
    expect(sh.text("type ll")).toBe("ll is aliased to 'ls -l'");
  });

  it("report a command that is not there, and keep the hidden ones hidden", () => {
    const sh = shell();
    expect(sh.text("which nothing")).toBe(
      "which: no nothing in (/usr/local/bin:/usr/bin:/bin)"
    );
    expect(sh.text("type nothing")).toBe("type: nothing: not found");
    expect(sh.text("type mico")).toBe("type: mico: not found");
    expect(sh.session.status).toBe(1);
    expect(sh.text("which")).toContain("Usage: which");
    expect(sh.text("type")).toContain("Usage: type");
  });
});

describe("history expansion by the shell", () => {
  it("remembers the history the page gives it", () => {
    const sh = shell({ history: ["echo one"] });
    expect(sh.text("history")).toBe("   1  echo one");
  });
});
