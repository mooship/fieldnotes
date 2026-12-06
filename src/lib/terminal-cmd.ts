import {
  absolutePath,
  type FileNode,
  fileText,
  type RootNode,
  type TerminalContext,
} from "./terminal-fs";
import { type Line, seg } from "./terminal-output";
import type {
  TerminalAction,
  TerminalEnv,
  TerminalSession,
} from "./terminal-session";
import type { VfsError } from "./terminal-vfs";

/** What one command receives: its words after expansion, and the text piped into it, if any. */
export interface CommandContext {
  name: string;
  args: string[];
  stdin?: string[];
  /** Output goes to a pipe or a file, not the screen, so `ls` prints one name per line. */
  piped?: boolean;
  ctx: TerminalContext;
  session: TerminalSession;
  env: TerminalEnv;
  root: RootNode;
  sudo?: boolean;
}

/** `out` is standard output, which pipes and redirects take. `err` is standard error, which always shows. */
export interface CommandResult {
  out: Line[];
  err: Line[];
  status: number;
  action?: TerminalAction;
}

export type Handler = (command: CommandContext) => CommandResult;

export const errorLine = (text: string): Line => [seg(text, "error")];

export function done(out: Line[] = [], action?: TerminalAction): CommandResult {
  return action
    ? { out, err: [], status: 0, action }
    : { out, err: [], status: 0 };
}

/** Output plus error messages, with a non-zero status only when there are messages. */
export function finish(
  out: Line[],
  messages: string[],
  status = 1,
  action?: TerminalAction
): CommandResult {
  const result: CommandResult = {
    out,
    err: messages.map(errorLine),
    status: messages.length > 0 ? status : 0,
  };
  return action ? { ...result, action } : result;
}

export function fail(message: string, status = 1): CommandResult {
  return finish([], [message], status);
}

/** A usage line is plain text on standard output, with the status a real tool gives for misuse. */
export function usage(text: string): CommandResult {
  return { out: [[seg(text)]], err: [], status: 2 };
}

const VFS_MESSAGES: Record<VfsError, string> = {
  missing: "No such file or directory",
  denied: "Permission denied",
  exists: "File exists",
  "is-dir": "Is a directory",
  "not-dir": "Not a directory",
  busy: "Device or resource busy",
  "into-self": "Invalid argument",
  unreadable: "Input/output error",
  full: "No space left on device",
};

export const vfsMessage = (error: VfsError): string => VFS_MESSAGES[error];

/** Text split into lines, without the empty one a closing newline would leave. */
export function splitText(text: string): string[] {
  if (text === "") {
    return [];
  }
  return (text.endsWith("\n") ? text.slice(0, -1) : text).split("\n");
}

export function changeDir(session: TerminalSession, cwd: string): void {
  session.oldCwd = session.cwd;
  session.vars.OLDPWD = absolutePath(session.cwd);
  session.cwd = cwd;
  session.vars.PWD = absolutePath(cwd);
}

/** The lines of a file for the text tools, or the reason it cannot be read. */
export function readLines(
  command: string,
  name: string,
  node: FileNode | { type: "dir" } | undefined
): { lines: string[] } | { error: string } {
  if (!node) {
    return { error: `${command}: ${name}: No such file or directory` };
  }
  if (node.type === "dir") {
    return { error: `${command}: ${name}: Is a directory` };
  }
  const text = fileText(node);
  return text === undefined
    ? { error: `${command}: ${name}: could not load the post text, try again` }
    : { lines: splitText(text) };
}

/** Flags such as `-in`, and the words that are not flags, in order. */
export function splitFlags(args: string[]): {
  flags: Set<string>;
  rest: string[];
} {
  const flags = new Set<string>();
  const rest: string[] = [];
  for (const arg of args) {
    if (/^-[A-Za-z0-9]+$/.test(arg)) {
      for (const letter of arg.slice(1)) {
        flags.add(letter);
      }
    } else {
      rest.push(arg);
    }
  }
  return { flags, rest };
}
