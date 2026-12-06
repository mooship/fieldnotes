import {
  type CommandContext,
  type CommandResult,
  errorLine,
  type Handler,
  vfsMessage,
} from "./terminal-cmd";
import { fileCommands } from "./terminal-cmd-files";
import { systemCommands } from "./terminal-cmd-system";
import { textCommands } from "./terminal-cmd-text";
import { closestCommand } from "./terminal-commands";
import { expandWords } from "./terminal-expand";
import {
  buildFs,
  entriesFor,
  type RootNode,
  resolvePath,
  type TerminalContext,
} from "./terminal-fs";
import {
  expandHistory,
  LINE_TOO_LONG,
  MAX_HISTORY,
  MAX_LINE_LENGTH,
} from "./terminal-history";
import { micoCommand } from "./terminal-mico";
import { type Line, lineText, plain, seg } from "./terminal-output";
import { type Command, literalWord, parse, type Word } from "./terminal-parse";
import {
  createSession,
  setVariable,
  type TerminalAction,
  type TerminalEnv,
  type TerminalResult,
  type TerminalSession,
} from "./terminal-session";
import { writeFile } from "./terminal-vfs";

export type {
  AnimateAction,
  TerminalAction,
  TerminalEnv,
  TerminalResult,
  TerminalSession,
} from "./terminal-session";
export type { TerminalContext };
export { createSession };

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

const HANDLERS: Record<string, Handler> = {
  ...fileCommands,
  ...textCommands,
  ...systemCommands,
};

/** Commands that may read the text of a post, so the index is loaded before they run. */
const READS_POSTS = new Set([
  "cat",
  "head",
  "tail",
  "wc",
  "grep",
  "sort",
  "uniq",
  "cut",
  "cp",
]);

/** The words rm must see as typed, because they start the rm -rf show. */
const SHOW_WORDS = ["*", "./*", "~/*", "/*", "/home/visitor/*"];
const ANYWHERE_WORDS = SHOW_WORDS.slice(2);

const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/;

function assignment(word: Word) {
  const [first] = word.parts;
  const match = first.quote === "none" ? ASSIGNMENT.exec(first.text) : null;
  if (!match) {
    return undefined;
  }
  return {
    name: match[0].slice(0, -1),
    value: {
      parts: [
        { text: first.text.slice(match[0].length), quote: "none" as const },
        ...word.parts.slice(1),
      ],
    },
  };
}

interface Run {
  ctx: TerminalContext;
  session: TerminalSession;
  env: TerminalEnv;
  root: RootNode;
}

function notFound(name: string): CommandResult {
  const suggestion = closestCommand(name);
  return {
    out: [],
    err: [
      errorLine(`${name}: command not found.`),
      [seg(suggestion ? `Did you mean '${suggestion}'?` : "Try help.", "dim")],
    ],
    status: 127,
  };
}

function runSimple(
  command: Command,
  stdin: string[] | undefined,
  inPipe: boolean,
  run: Run
): CommandResult {
  const { session, root } = run;
  const expansion = {
    vars: session.vars,
    status: session.status,
    list: (prefix: string) => entriesFor(root, session.cwd, prefix),
  };
  const first = command.words[0] ? literalWord(command.words[0]) : "";
  const keepsShow = ["rm", "sudo"].includes(first.toLowerCase());
  const keepLiteral = keepsShow
    ? new Set(session.cwd === "~" ? SHOW_WORDS : ANYWHERE_WORDS)
    : undefined;

  const assignments = command.words.map(assignment);
  if (
    command.words.length > 0 &&
    assignments.every((item) => item !== undefined)
  ) {
    const inert = { ...expansion, list: () => [] };
    const err: Line[] = [];
    for (const item of assignments) {
      const refusal = setVariable(
        session.vars,
        item.name,
        expandWords([item.value], inert).join(" ")
      );
      if (refusal) {
        err.push(errorLine(`psh: ${item.name}: ${refusal}`));
      }
    }
    return { out: [], err, status: err.length > 0 ? 1 : 0 };
  }

  const words = expandWords(command.words, { ...expansion, keepLiteral });
  let target: { segments: string[]; name: string } | undefined;
  for (const redirect of command.redirects) {
    const names = expandWords([redirect.target], expansion);
    if (names.length !== 1) {
      return {
        out: [],
        err: [
          errorLine(`psh: ${literalWord(redirect.target)}: ambiguous redirect`),
        ],
        status: 1,
      };
    }
    const segments = resolvePath(session.cwd, names[0]);
    const error = writeFile(root, segments, "", redirect.op === ">>");
    if (error) {
      return {
        out: [],
        err: [errorLine(`psh: ${names[0]}: ${vfsMessage(error)}`)],
        status: 1,
      };
    }
    target = { segments, name: names[0] };
  }
  if (words.length === 0) {
    return { out: [], err: [], status: 0 };
  }

  const name = words[0].toLowerCase();
  const handler = Object.hasOwn(HANDLERS, name) ? HANDLERS[name] : undefined;
  if (!handler) {
    return notFound(name);
  }
  const input: CommandContext = {
    name,
    args: words.slice(1),
    ...(stdin ? { stdin } : {}),
    piped: inPipe || command.redirects.length > 0,
    ctx: run.ctx,
    session,
    env: run.env,
    root,
  };
  const result = handler(input);
  if (!target) {
    return result;
  }
  const text = result.out.map(lineText).join("\n");
  const error = writeFile(root, target.segments, text ? `${text}\n` : "", true);
  if (error) {
    return {
      out: [],
      err: [
        ...result.err,
        errorLine(`psh: ${target.name}: ${vfsMessage(error)}`),
      ],
      status: 1,
    };
  }
  return { ...result, out: [] };
}

function runPipeline(commands: Command[], run: Run) {
  let stdin: string[] | undefined;
  const lines: Line[] = [];
  let status = 0;
  let action: TerminalAction | undefined;
  commands.forEach((command, index) => {
    const feeds = index < commands.length - 1;
    const result = runSimple(command, stdin, feeds, run);
    status = result.status;
    action = result.action ?? action;
    if (feeds) {
      stdin = result.out.map(lineText);
      lines.push(...result.err);
    } else {
      lines.push(...result.out, ...result.err);
    }
  });
  return { lines, status, action };
}

export function runCommand(
  input: string,
  ctx: TerminalContext,
  session: TerminalSession,
  env: TerminalEnv
): TerminalResult {
  const answer = (lines: Line[], status = 0): TerminalResult => {
    session.status = status;
    return { lines, cwd: session.cwd };
  };
  if (input.length > MAX_LINE_LENGTH) {
    return answer([errorLine(`psh: ${LINE_TOO_LONG}`)], 2);
  }
  const collapsed = input.trim().replace(/\s+/g, " ");
  if (!collapsed) {
    return { lines: [], cwd: session.cwd };
  }
  const phrase = collapsed.toLowerCase();
  if (Object.hasOwn(CHEATS, phrase)) {
    return answer(CHEATS[phrase].map(plain));
  }
  const mico = micoCommand(
    collapsed.toLowerCase(),
    session.history,
    new Date(env.now).getUTCFullYear()
  );
  if (mico) {
    return answer(mico);
  }
  const parsed = parse(input, session.aliases);
  if (!parsed.ok) {
    return answer([errorLine(`psh: ${parsed.error}`)], 2);
  }
  const run: Run = {
    ctx,
    session,
    env,
    root: buildFs(ctx, session.notes, session.texts),
  };
  const lines: Line[] = [];
  let action: TerminalAction | undefined;
  for (const { connector, pipeline } of parsed.items) {
    const skip =
      (connector === "&&" && session.status !== 0) ||
      (connector === "||" && session.status === 0);
    if (skip) {
      continue;
    }
    const result = runPipeline(pipeline, run);
    lines.push(...result.lines);
    action = result.action ?? action;
    session.status = result.status;
  }
  return action
    ? { lines, action, cwd: session.cwd }
    : { lines, cwd: session.cwd };
}

export interface PreparedLine {
  line: string;
  /** The line after `!!` and friends were filled in, shown when it differs from what was typed. */
  expanded: boolean;
  error?: string;
}

/** Expands history references and records the line, before anything is echoed or run. */
export function prepareLine(
  raw: string,
  session: TerminalSession
): PreparedLine {
  const result = expandHistory(raw, session.history);
  if (!result.ok) {
    return { line: raw, expanded: false, error: result.error };
  }
  if (raw.length > MAX_LINE_LENGTH || result.line.length > MAX_LINE_LENGTH) {
    return { line: raw, expanded: false, error: LINE_TOO_LONG };
  }
  if (result.line.trim()) {
    session.history.push(result.line);
    if (session.history.length > MAX_HISTORY) {
      session.history.splice(0, session.history.length - MAX_HISTORY);
    }
  }
  return { line: result.line, expanded: result.changed };
}

/** Whether the line runs a command that may read post text, and the text has not loaded. */
export function needsPostText(line: string, session: TerminalSession): boolean {
  if (session.texts) {
    return false;
  }
  const parsed = parse(line, session.aliases);
  return (
    parsed.ok &&
    parsed.items.some(({ pipeline }) =>
      pipeline.some(
        (command) =>
          command.words[0] !== undefined &&
          READS_POSTS.has(literalWord(command.words[0]).toLowerCase())
      )
    )
  );
}

/**
Runs a prepared line. The first line that may read a post loads the post text
once; if that fails the commands say so and the next such line tries again.
*/
export async function runLine(
  line: string,
  ctx: TerminalContext,
  session: TerminalSession,
  env: TerminalEnv,
  loadTexts: () => Promise<Record<string, string> | undefined>
): Promise<TerminalResult> {
  if (needsPostText(line, session)) {
    session.texts = await loadTexts();
  }
  return runCommand(line, ctx, session, env);
}
