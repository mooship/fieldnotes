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

const PATH_COMMANDS = new Set(["ls", "tree", "cat", "open", "head"]);
const BARE_NAME_COMMANDS = new Set(["cat", "open", "head"]);
const PETAL_SUBCOMMANDS = ["install", "list", "search", "update"];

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

function finish(
  input: string,
  head: string,
  matches: string[],
  single: string
): Completion {
  if (matches.length === 0) {
    return { value: input, options: [] };
  }
  if (matches.length === 1) {
    return { value: `${head}${matches[0]}${single}`, options: [] };
  }
  return { value: `${head}${commonPrefix(matches)}`, options: matches };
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

/**
What Tab does to the input. `options` is empty when there is nothing to offer,
and holds every match when more than one is left, so a second Tab can list them.
*/
export function complete(
  input: string,
  cwd: string,
  root: RootNode
): Completion {
  if (input.trim() === "") {
    return { value: input, options: [] };
  }
  const trailing = /\s$/.test(input);
  const tokens = input.trim().split(/\s+/);
  if (tokens.length === 1 && !trailing) {
    const matches = [...COMMAND_NAMES, ...HIDDEN_COMMAND_NAMES].filter((name) =>
      name.startsWith(tokens[0])
    );
    return finish(input, "", matches, " ");
  }
  const command = tokens[0].toLowerCase();
  const current = trailing ? "" : tokens[tokens.length - 1];
  const head = trailing ? input : input.slice(0, input.length - current.length);
  if (command === "sound") {
    return finish(
      input,
      head,
      ["on", "off"].filter((word) => word.startsWith(current)),
      ""
    );
  }
  if (command === "petal" && tokens.length === (trailing ? 1 : 2)) {
    return finish(
      input,
      head,
      PETAL_SUBCOMMANDS.filter((word) => word.startsWith(current)),
      " "
    );
  }
  if (command === "pet" && tokens.length === (trailing ? 1 : 2)) {
    return finish(
      input,
      head,
      ["mico"].filter((word) => word.startsWith(current)),
      ""
    );
  }
  if (command === "man" || command === "help") {
    return finish(
      input,
      head,
      COMMAND_NAMES.filter((name) => name.startsWith(current)),
      ""
    );
  }
  if (command === "cd" || PATH_COMMANDS.has(command)) {
    const { names, base } = pathCandidates(root, cwd, command, current);
    return finish(input, `${head}${base}`, names, "");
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
