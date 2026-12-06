import { bannerLines, cowsayLines, fortune, rainFrames } from "./terminal-art";
import {
  COMMANDS,
  closestCommand,
  findCommand,
  GROUPS,
} from "./terminal-commands";
import {
  absolutePath,
  buildFs,
  findFile,
  listNode,
  lookup,
  type RootNode,
  resolvePath,
  segmentsToCwd,
  type Target,
  type TerminalContext,
  treeLines,
} from "./terminal-fs";
import { micoCommand } from "./terminal-mico";
import { blank, type Line, plain, seg } from "./terminal-output";
import { type ExternalTarget, petal } from "./terminal-petal";
import { rm, type WipeAction } from "./terminal-rm";
import { formatDateTime, formatDuration } from "./terminal-time";

export type { TerminalContext } from "./terminal-fs";

export type TerminalAction =
  | { type: "clear" }
  | { type: "sound"; enabled: boolean }
  | {
      type: "animate";
      frames: Line[][];
      intervalMs: number;
      done: Line[];
    }
  | ExternalTarget
  | WipeAction
  | Target;

export type AnimateAction = Extract<TerminalAction, { type: "animate" }>;

export interface TerminalSession {
  cwd: string;
  history: string[];
}

/** Everything the logic needs from the outside world, so it never reads a clock or the page. */
export interface TerminalEnv {
  now: number;
  startedAt: number;
  reducedMotion: boolean;
  seed: number;
  columns: number;
}

export interface TerminalResult {
  lines: Line[];
  action?: TerminalAction;
  cwd: string;
}

/**
Typed phrases from games the author grew up with. Every reply is written for
this site: no game text, audio or artwork is reused.
*/
export const CHEATS: Record<string, string[]> = {
  "how do you turn this on": [
    "A shiny sports car skids onto the desktop, does one lap and leaves.",
    "Nothing else happens. This is a website.",
  ],
  coinage: ["+1000 gold. Your tax collector is suspiciously cheerful."],
  "show me the money": ["+10000 minerals, +10000 gas. Supply blocked anyway."],
  rosebud: ["§1000 added to the household. The neighbours are watching."],
  kane: ["Kane lives. Your session is, regrettably, not under his control."],
  creeper: ["ssssss...", "Aw man."],
  codec: ["All lines are busy. Try 140.85."],
  snake: [
    "Snake? Snake?! SNAAAKE!",
    "(He is in a cardboard box. Do not disturb.)",
  ],
  "heavy machine gun": [
    "H-E-A-V-Y M-A-C-H-I-N-E G-U-N! Ammo: infinite (pretend).",
  ],
  dino: [
    "    __",
    "   / _)  rawr",
    "  /|  |",
    " (_/\\_/",
    "(this one only eats bugs)",
  ],
  "use the force": ["You feel a disturbance. It is the page scrolling."],
  "make it so": [
    "Engaged. Nothing visibly changed, which is how you know it worked.",
  ],
  "red alert": ["Shields up. The scanlines are now slightly more serious."],
};

const RAIN_ROWS = 6;
const RAIN_FRAMES = 15;
const RAIN_INTERVAL_MS = 200;

const error = (text: string): Line => [seg(text, "error")];

function helpLines(): Line[] {
  const lines: Line[] = [];
  for (const group of GROUPS) {
    lines.push([seg(group, "accent")]);
    for (const command of COMMANDS.filter((item) => item.group === group)) {
      lines.push([
        seg(`  ${command.name.padEnd(9)}`, "key"),
        seg(command.summary),
      ]);
    }
    lines.push(blank());
  }
  lines.push([
    seg(
      "Tab completes, Up and Down walk your history, man <command> explains.",
      "dim"
    ),
  ]);
  lines.push([
    seg("There are other things to type, if you know your games.", "dim"),
  ]);
  return lines;
}

function manLines(name: string): Line[] {
  const command = findCommand(name);
  if (!command) {
    return [error(`No manual entry for ${name}`)];
  }
  return [
    [seg("NAME", "accent")],
    plain(`  ${command.name} - ${command.summary}`),
    blank(),
    [seg("USAGE", "accent")],
    [seg(`  ${command.usage}`, "key")],
    blank(),
    [seg("DESCRIPTION", "accent")],
    ...command.details.map((detail) => plain(`  ${detail}`)),
  ];
}

function headLines(root: RootNode, cwd: string, name: string): Line[] {
  const node = lookup(root, resolvePath(cwd, name)) ?? findFile(root, name);
  if (!node) {
    return [error(`head: ${name}: No such file or directory`)];
  }
  if (node.type === "dir") {
    return [error(`head: ${name}: Is a directory`)];
  }
  return [
    [seg(node.title, "accent")],
    ...(node.date ? [[seg(node.date, "dim")]] : []),
    plain(node.info),
  ];
}

function listLines(
  root: RootNode,
  cwd: string,
  args: string[],
  columns: number
): Line[] {
  const long = args.some((arg) => arg.startsWith("-") && arg.includes("l"));
  const paths = args.filter((arg) => !arg.startsWith("-"));
  const targets = paths.length > 0 ? paths : ["."];
  const lines: Line[] = [];
  for (const path of targets) {
    const node = lookup(root, resolvePath(cwd, path));
    if (!node) {
      lines.push(
        error(`ls: cannot access '${path}': No such file or directory`)
      );
      continue;
    }
    if (targets.length > 1) {
      lines.push([seg(`${path}:`, "dim")]);
    }
    lines.push(...listNode(node, long, columns));
    if (targets.length > 1) {
      lines.push(blank());
    }
  }
  return lines;
}

function openNode(
  command: "cat" | "open",
  name: string,
  root: RootNode,
  cwd: string
): Pick<TerminalResult, "lines" | "action"> {
  if (!name) {
    return { lines: [plain(`Usage: ${command} <name>`)] };
  }
  const node = lookup(root, resolvePath(cwd, name)) ?? findFile(root, name);
  if (!node) {
    return {
      lines: [error(`${command}: ${name}: No such file or directory`)],
    };
  }
  if (node.type === "dir") {
    return {
      lines: [error(`${command}: ${name}: Is a directory, try ls ${name}`)],
    };
  }
  return {
    lines: [[seg(`Opening ${node.title}...`, "ok")]],
    action: node.target,
  };
}

export function runCommand(
  input: string,
  ctx: TerminalContext,
  session: TerminalSession,
  env: TerminalEnv
): TerminalResult {
  const { cwd } = session;
  const done = (lines: Line[], action?: TerminalAction): TerminalResult =>
    action ? { lines, action, cwd } : { lines, cwd };
  const collapsed = input.trim().replace(/\s+/g, " ");
  if (!collapsed) {
    return done([]);
  }
  const cheat = CHEATS[collapsed.toLowerCase()];
  if (cheat) {
    return done(cheat.map(plain));
  }
  const mico = micoCommand(
    collapsed.toLowerCase(),
    session.history,
    new Date(env.now).getUTCFullYear()
  );
  if (mico) {
    return done(mico);
  }
  const [word, ...args] = collapsed.split(" ");
  const command = word.toLowerCase();
  const rest = args.join(" ");
  const root = buildFs(ctx);
  const uptime = formatDuration(env.now - env.startedAt);

  switch (command) {
    case "help":
      return done(helpLines());
    case "man":
      return done(
        rest
          ? manLines(rest.toLowerCase())
          : [plain("What manual page do you want? Try man ls.")]
      );
    case "whoami":
      return done([
        plain("visitor, which is you."),
        plain("This place belongs to Timothy Brits, software developer."),
      ]);
    case "about":
      return done([
        plain(
          "Timothy Brits is a software developer in Pretoria, South Africa."
        ),
        plain("Try `ls writing` or `open now`."),
      ]);
    case "neofetch":
    case "fetch":
      return done(
        bannerLines({
          uptime,
          programs: ctx.windows.length,
          posts: ctx.posts.length,
          columns: env.columns,
        })
      );
    case "date":
      return done([plain(formatDateTime(env.now))]);
    case "uptime":
      return done([plain(`up ${uptime}`)]);
    case "history":
      return done(
        session.history.map((entry, index) => [
          seg(`${String(index + 1).padStart(4)}  `, "dim"),
          seg(entry),
        ])
      );
    case "pwd":
      return done([plain(absolutePath(cwd))]);
    case "cd": {
      if (args.length > 1) {
        return done([error("cd: too many arguments")]);
      }
      const target = args[0] ?? "~";
      const segments = resolvePath(cwd, target);
      const node = lookup(root, segments);
      if (!node) {
        return done([error(`cd: ${target}: No such file or directory`)]);
      }
      if (node.type === "file") {
        return done([error(`cd: ${target}: Not a directory`)]);
      }
      return {
        lines: [],
        cwd: segmentsToCwd(segments.map((part) => part.toLowerCase())),
      };
    }
    case "ls":
      return done(listLines(root, cwd, args, env.columns));
    case "tree": {
      const target = args[0];
      const node = lookup(root, resolvePath(cwd, target ?? "."));
      if (!node) {
        return done([error(`tree: ${target}: No such file or directory`)]);
      }
      return done(treeLines(node, target ?? cwd));
    }
    case "cat":
    case "open": {
      const result = openNode(command, rest, root, cwd);
      return done(result.lines, result.action);
    }
    case "head":
      return done(
        rest ? headLines(root, cwd, rest) : [plain("Usage: head <post>")]
      );
    case "echo":
      return done([plain(rest)]);
    case "clear":
      return done([], { type: "clear" });
    case "sound": {
      const choice = rest.toLowerCase();
      if (choice === "on" || choice === "off") {
        return done([plain(`Sound ${choice}.`)], {
          type: "sound",
          enabled: choice === "on",
        });
      }
      return done([plain("Usage: sound on|off")]);
    }
    case "fortune":
      return done([plain(fortune(env.seed))]);
    case "cowsay":
      return done(cowsayLines(rest, env.columns));
    case "rain":
      if (env.reducedMotion) {
        return done([
          plain(
            "No rain: your system asks for less motion. Imagine it falling."
          ),
        ]);
      }
      return done([], {
        type: "animate",
        frames: rainFrames({
          columns: env.columns,
          rows: RAIN_ROWS,
          count: RAIN_FRAMES,
          seed: env.seed,
        }),
        intervalMs: RAIN_INTERVAL_MS,
        done: [plain("The rain eases.")],
      });
    case "petal": {
      const result = petal(args, ctx);
      return done(result.lines, result.action);
    }
    case "rm":
    case "sudo": {
      const sudo = command === "sudo";
      if (sudo && args[0]?.toLowerCase() !== "rm") {
        return done([
          plain("Nice try. This incident will be reported to nobody."),
        ]);
      }
      const result = rm(sudo ? args.slice(1) : args, {
        cwd,
        root,
        sudo,
        reducedMotion: env.reducedMotion,
      });
      return done(result.lines, result.action);
    }
    default: {
      const suggestion = closestCommand(command);
      return done([
        error(`${command}: command not found.`),
        suggestion
          ? [seg(`Did you mean '${suggestion}'?`, "dim")]
          : [seg("Try help.", "dim")],
      ]);
    }
  }
}
