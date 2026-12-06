import {
  findFile,
  HOME_PATH,
  lookup,
  type RootNode,
  resolvePath,
} from "./terminal-fs";
import { type Line, plain, seg } from "./terminal-output";

export type WipeStepName =
  | "delete"
  | "crumble"
  | "panic"
  | "restore"
  | "recover";

export interface WipeStep {
  name: WipeStepName;
  durationMs: number;
}

/**
The whole joke as data: the browser script only walks this list, so the pacing
is changed here. About nine seconds, and nothing in it flashes.
*/
export const WIPE_STEPS: readonly WipeStep[] = [
  { name: "delete", durationMs: 1800 },
  { name: "crumble", durationMs: 2200 },
  { name: "panic", durationMs: 2200 },
  { name: "restore", durationMs: 2200 },
  { name: "recover", durationMs: 800 },
];

export const WIPE_TOTAL_MS = WIPE_STEPS.reduce(
  (sum, step) => sum + step.durationMs,
  0
);

export const PANIC_LINES: readonly string[] = [
  "Petrichor panic: not syncing: nothing left to render",
  "CPU: 0 PID: 1 Comm: petrichor Not tainted",
  "Call Trace:",
  "  render_everything+0x0/0x0",
  "  paint_wallpaper+0x0/0x0",
  "  open_window+0x0/0x0",
  "---[ end Petrichor panic ]---",
];

export const RESTORE_LABEL = "Restoring from backup";
export const WIPE_ANNOUNCE_START =
  "Pretend deletion started. Nothing is really being removed.";
export const WIPE_ANNOUNCE_END = "Pretend deletion over. Everything is back.";

const RECOVERED = "Just kidding. Nothing was harmed.";
const REDUCED_LINES = 3;
const MIN_DELAY_MS = 10;

export interface WipeAction {
  type: "wipe";
  removed: Line[];
  recovered: Line[];
  steps: readonly WipeStep[];
}

export interface RmContext {
  cwd: string;
  root: RootNode;
  sudo: boolean;
  reducedMotion: boolean;
}

export interface RmResult {
  lines: Line[];
  action?: WipeAction;
}

/** Milliseconds between printed lines so `count` of them fill one step. */
export function removalDelay(count: number, durationMs: number): number {
  return Math.max(MIN_DELAY_MS, Math.floor(durationMs / Math.max(1, count)));
}

export interface Flags {
  recursive: boolean;
  force: boolean;
  targets: string[];
}

export function parseRmArgs(args: string[]): Flags {
  const flags: Flags = { recursive: false, force: false, targets: [] };
  for (const arg of args) {
    if (arg === "--recursive") {
      flags.recursive = true;
    } else if (arg === "--force") {
      flags.force = true;
    } else if (arg.startsWith("--")) {
    } else if (arg.startsWith("-")) {
      flags.recursive ||= /[rR]/.test(arg);
      flags.force ||= arg.includes("f");
    } else {
      flags.targets.push(arg);
    }
  }
  return flags;
}

const EVERYTHING = new Set([
  "/",
  "/*",
  "~",
  "~/",
  "~/*",
  HOME_PATH,
  `${HOME_PATH}/`,
  `${HOME_PATH}/*`,
]);
const HERE = new Set([".", "./", "*", "./*"]);

/**
The forms that start the show. `.` and `*` count only at the top of home, and
`..` never does, so nothing wipes by accident from a folder.
*/
export function isWipeCommand(args: string[], cwd: string): boolean {
  const { recursive, force, targets } = parseRmArgs(args);
  return (
    recursive &&
    force &&
    targets.some(
      (target) => EVERYTHING.has(target) || (cwd === "~" && HERE.has(target))
    )
  );
}

function removedLines(root: RootNode): Line[] {
  const lines: Line[] = [];
  for (const folder of root.children) {
    for (const child of folder.children) {
      lines.push([seg(`removed '${folder.name}/${child.name}'`, "dim")]);
    }
    lines.push([seg(`removed directory '${folder.name}'`, "dim")]);
  }
  return lines;
}

function textOnly(root: RootNode): Line[] {
  const removed = removedLines(root);
  const lines = removed.slice(0, REDUCED_LINES);
  if (removed.length > REDUCED_LINES) {
    lines.push([seg(`... and ${removed.length - REDUCED_LINES} more`, "dim")]);
  }
  lines.push(plain("Restoring from backup... done."), [seg(RECOVERED, "ok")]);
  return lines;
}

export function sudoLines(): Line[] {
  return [
    plain("[sudo] password for visitor: ********"),
    plain("Permission granted. Brave, and a little reckless."),
  ];
}

function error(text: string): Line {
  return [seg(text, "error")];
}

function refuse(
  target: string,
  flags: Flags,
  root: RootNode,
  cwd: string
): Line[] {
  const quoted = `'${target}'`;
  if (/(^|\/)\.\.?$/.test(target)) {
    return [
      error(`rm: refusing to remove '.' or '..' directory: skipping ${quoted}`),
    ];
  }
  const segments = resolvePath(cwd, target);
  const node = lookup(root, segments) ?? findFile(root, target);
  if (!node) {
    return flags.force
      ? []
      : [error(`rm: cannot remove ${quoted}: No such file or directory`)];
  }
  if (node.type === "dir" && !flags.recursive) {
    return [error(`rm: cannot remove ${quoted}: Is a directory`)];
  }
  if (node.type === "dir" && segments.length === 0) {
    return [
      error(`rm: it is dangerous to operate recursively on ${quoted}`),
      error("rm: use --no-preserve-root to override this failsafe"),
    ];
  }
  const isPost =
    node.type === "file" ? node.kind === "post" : node.name === "writing";
  return [
    error(
      isPost
        ? `rm: cannot remove ${quoted}: those are staying`
        : `rm: cannot remove ${quoted}: Permission denied`
    ),
  ];
}

export function rm(args: string[], context: RmContext): RmResult {
  const { cwd, root, sudo, reducedMotion } = context;
  const attitude = sudo ? sudoLines() : [];
  if (isWipeCommand(args, cwd)) {
    if (reducedMotion) {
      return { lines: [...attitude, ...textOnly(root)] };
    }
    return {
      lines: attitude,
      action: {
        type: "wipe",
        removed: removedLines(root),
        recovered: [[seg(RECOVERED, "ok")]],
        steps: WIPE_STEPS,
      },
    };
  }
  const flags = parseRmArgs(args);
  if (flags.targets.length === 0) {
    return { lines: [error("rm: missing operand")] };
  }
  return {
    lines: flags.targets.flatMap((target) => refuse(target, flags, root, cwd)),
  };
}
