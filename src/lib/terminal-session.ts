import {
  createNotes,
  type DirNode,
  HOME_PATH,
  type Target,
} from "./terminal-fs";
import type { Line } from "./terminal-output";
import type { ExternalTarget } from "./terminal-petal";
import type { WipeAction } from "./terminal-rm";

export type TerminalAction =
  | { type: "clear" }
  | { type: "exit" }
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

/** Everything the shell remembers between lines. It lives in memory and is gone when the page is. */
export interface TerminalSession {
  cwd: string;
  /** The folder before the last `cd`, for `cd -`. */
  oldCwd?: string;
  history: string[];
  vars: Record<string, string>;
  aliases: Record<string, string>;
  /** The exit status of the last pipeline, for `$?`. */
  status: number;
  /** The visitor's writable folder. */
  notes: DirNode;
  /** Plain text of every post by slug, once the index has loaded. */
  texts?: Record<string, string>;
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

export const MAX_VARIABLE_VALUE = 4096;
export const MAX_VARIABLES_TOTAL = 16 * 1024;

/** Stores a variable unless a cap would be passed; returns the reason when it refuses, and never throws. */
export function setVariable(
  vars: Record<string, string>,
  name: string,
  value: string
): string | undefined {
  if (value.length > MAX_VARIABLE_VALUE) {
    return `variable too long (the limit is ${MAX_VARIABLE_VALUE} characters)`;
  }
  let total = name.length + value.length;
  for (const [key, text] of Object.entries(vars)) {
    if (key !== name) {
      total += key.length + text.length;
    }
  }
  if (total > MAX_VARIABLES_TOTAL) {
    return `too many variables (the limit is ${MAX_VARIABLES_TOTAL / 1024} KiB in all)`;
  }
  vars[name] = value;
  return undefined;
}

export const HOSTNAME = "petrichor";
export const SHELL_NAME = "psh";

export function createSession(): TerminalSession {
  return {
    cwd: "~",
    history: [],
    vars: {
      HOME: HOME_PATH,
      USER: "visitor",
      LOGNAME: "visitor",
      HOSTNAME,
      SHELL: "/usr/bin/psh",
      PATH: "/usr/local/bin:/usr/bin:/bin",
      LANG: "en_ZA.UTF-8",
      TERM: "xterm-256color",
      PWD: HOME_PATH,
    },
    aliases: {},
    status: 0,
    notes: createNotes(),
  };
}
