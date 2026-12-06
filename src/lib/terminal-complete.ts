import { COMMAND_NAMES, HIDDEN_COMMAND_NAMES } from "./terminal-commands";
import {
  displayName,
  type FsNode,
  lookup,
  type RootNode,
  resolvePath,
} from "./terminal-fs";
import { type Line, seg } from "./terminal-output";

export interface Completion {
  value: string;
  options: string[];
}

/** What the shell knows beyond the filesystem: variable names and aliases. */
export interface CompletionScope {
  vars?: Record<string, string>;
  aliases?: Record<string, string>;
}

const PATH_COMMANDS = new Set([
  "ls",
  "tree",
  "cat",
  "open",
  "head",
  "tail",
  "wc",
  "sort",
  "uniq",
  "cut",
  "grep",
  "find",
  "rm",
  "cp",
  "mv",
  "mkdir",
  "touch",
]);
const BARE_NAME_COMMANDS = new Set([
  "cat",
  "open",
  "head",
  "tail",
  "wc",
  "sort",
  "uniq",
  "cut",
  "grep",
]);
const PETAL_SUBCOMMANDS = ["install", "list", "search", "update"];
const SPECIAL = /[\s\\"'$&;|<>*?()]/g;
const VARIABLE = /^\$\{?([A-Za-z_][A-Za-z0-9_]*)?$/;

type Quote = "" | '"' | "'";

interface Position {
  /** Finished words of the command being typed, the command name first. */
  words: string[];
  /** The word under the cursor, with quotes and backslashes removed. */
  current: string;
  /** Where that word starts in the input, counting an opening quote. */
  start: number;
  quote: Quote;
  /** True when the word is the target of a redirect. */
  redirect: boolean;
}

/**
Splits the input at the end into the command being typed. A separator starts
a new command and a redirect marks the next word as a path. An unfinished
quote is allowed, since that is what a person is typing.
*/
function locate(input: string): Position {
  let words: string[] = [];
  let current = "";
  let start = 0;
  let inWord = false;
  let quote: Quote = "";
  let redirect = false;
  let target = false;
  const end = () => {
    if (!inWord) {
      return;
    }
    if (!target) {
      words.push(current);
    }
    target = false;
    inWord = false;
    current = "";
  };
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) {
        quote = "";
      } else if (ch === "\\" && quote === '"' && i + 1 < input.length) {
        i += 1;
        current += input[i];
      } else {
        current += ch;
      }
    } else if (ch === "\\" && i + 1 < input.length) {
      if (!inWord) {
        inWord = true;
        start = i;
        target = redirect;
        redirect = false;
      }
      i += 1;
      current += input[i];
    } else if (/\s/.test(ch)) {
      end();
    } else if (";|&<>".includes(ch)) {
      end();
      if (ch === ">") {
        redirect = true;
      } else {
        words = [];
        redirect = false;
      }
    } else {
      if (!inWord) {
        inWord = true;
        start = i;
        target = redirect;
        redirect = false;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
      } else {
        current += ch;
      }
    }
  }
  if (!inWord) {
    return { words, current: "", start: input.length, quote: "", redirect };
  }
  return { words, current, start, quote, redirect: target };
}

function commonPrefix(words: string[]): string {
  let prefix = words[0];
  for (const word of words.slice(1)) {
    let end = 0;
    while (
      end < prefix.length &&
      end < word.length &&
      prefix[end].toLowerCase() === word[end].toLowerCase()
    ) {
      end += 1;
    }
    prefix = prefix.slice(0, end);
  }
  return prefix;
}

function escapeWord(text: string, quote: Quote): string {
  return quote ? text : text.replace(SPECIAL, "\\$&");
}

function finish(
  input: string,
  where: Position,
  base: string,
  matches: string[],
  single: string,
  quote: Quote = where.quote
): Completion {
  if (matches.length === 0) {
    return { value: input, options: [] };
  }
  const head = `${input.slice(0, where.start)}${where.quote}`;
  if (matches.length === 1) {
    const closing = matches[0].endsWith("/") ? "" : where.quote;
    const text = escapeWord(`${base}${matches[0]}`, quote);
    return { value: `${head}${text}${closing}${single}`, options: [] };
  }
  const text = escapeWord(`${base}${commonPrefix(matches)}`, quote);
  return { value: `${head}${text}`, options: matches };
}

function startsWith(names: readonly string[], prefix: string): string[] {
  return [...new Set(names)].filter((name) => name.startsWith(prefix));
}

function pathCandidates(
  root: RootNode,
  cwd: string,
  command: string,
  current: string
): { names: string[]; base: string } {
  const slash = current.lastIndexOf("/");
  const dirPart = current.slice(0, slash + 1);
  const prefix = current.slice(slash + 1).toLowerCase();
  const folder = lookup(root, resolvePath(cwd, dirPart));
  const pool: FsNode[] = folder?.type === "dir" ? [...folder.children] : [];
  if (dirPart === "" && BARE_NAME_COMMANDS.has(command)) {
    for (const group of root.children) {
      pool.push(...group.children.filter((child) => child.type === "file"));
    }
  }
  const names = pool
    .filter((node) => command !== "cd" || node.type === "dir")
    .filter((node) => node.name.toLowerCase().startsWith(prefix))
    .map(displayName);
  return { names: [...new Set(names)], base: dirPart };
}

/** The command a word runs, following one level of alias. */
function commandOf(word: string, aliases: Record<string, string>): string {
  const target = Object.hasOwn(aliases, word) ? aliases[word] : word;
  return (target.trim().split(/\s+/)[0] || word).toLowerCase();
}

function completePath(
  input: string,
  where: Position,
  cwd: string,
  root: RootNode,
  command: string
): Completion {
  const { names, base } = pathCandidates(root, cwd, command, where.current);
  return finish(input, where, base, names, "");
}

/**
What Tab does to the input. `options` is empty when there is nothing to offer,
and holds every match when more than one is left, so a second Tab can list them.
*/
export function complete(
  input: string,
  cwd: string,
  root: RootNode,
  scope: CompletionScope = {}
): Completion {
  if (input.trim() === "") {
    return { value: input, options: [] };
  }
  const vars = scope.vars ?? {};
  const aliases = scope.aliases ?? {};
  const where = locate(input);
  const { words, current } = where;
  if (where.quote !== "'") {
    const variable = VARIABLE.exec(current);
    if (variable) {
      const braced = current.startsWith("${");
      const lead = braced ? "${" : "$";
      const matches = startsWith(Object.keys(vars), variable[1] ?? "").map(
        (name) => `${lead}${name}`
      );
      return finish(input, where, "", matches, braced ? "}" : "", "'");
    }
  }
  if (where.redirect) {
    return completePath(input, where, cwd, root, "");
  }
  if (words.length === 0) {
    const matches = startsWith(
      [...COMMAND_NAMES, ...HIDDEN_COMMAND_NAMES, ...Object.keys(aliases)],
      current
    );
    return finish(input, where, "", matches, " ");
  }
  const command = commandOf(words[0], aliases);
  if (command === "sound") {
    return finish(input, where, "", startsWith(["on", "off"], current), "");
  }
  if (command === "petal" && words.length === 1) {
    return finish(
      input,
      where,
      "",
      startsWith(PETAL_SUBCOMMANDS, current),
      " "
    );
  }
  if (command === "pet" && words.length === 1) {
    return finish(input, where, "", startsWith(["mico"], current), "");
  }
  if (["man", "help", "which", "type"].includes(command)) {
    const pool =
      command === "man" || command === "help"
        ? COMMAND_NAMES
        : [...COMMAND_NAMES, ...Object.keys(aliases)];
    return finish(input, where, "", startsWith(pool, current), "");
  }
  if (command === "unalias") {
    return finish(
      input,
      where,
      "",
      startsWith(Object.keys(aliases), current),
      ""
    );
  }
  if (["export", "unset", "printenv"].includes(command)) {
    return finish(input, where, "", startsWith(Object.keys(vars), current), "");
  }
  if (command === "cd" || PATH_COMMANDS.has(command)) {
    const flagged = current.startsWith("-");
    const operands = words.slice(1).filter((word) => !word.startsWith("-"));
    const waitingForPattern = command === "grep" && operands.length === 0;
    const waitingForName = command === "find" && words.at(-1) === "-name";
    if (flagged || waitingForPattern || waitingForName) {
      return { value: input, options: [] };
    }
    return completePath(input, where, cwd, root, command);
  }
  return { value: input, options: [] };
}

/** The matches left after a second Tab, on one line that wraps. */
export function optionsLine(options: string[]): Line {
  return options.flatMap((option, index) => [
    ...(index > 0 ? [seg("  ")] : []),
    seg(option, option.endsWith("/") ? "dir" : undefined),
  ]);
}
