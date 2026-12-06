import { literalWord, type Word } from "./terminal-parse";

export interface DirEntry {
  name: string;
  dir: boolean;
}

/** What expansion needs from the shell, so it never reads the filesystem itself. */
export interface ExpandEnv {
  vars: Record<string, string>;
  status: number;
  /** The entries of the folder a path prefix names (`""` is the current one), empty if it is missing. */
  list: (prefix: string) => DirEntry[];
  /** Words to hand over exactly as typed, such as `*` for rm. */
  keepLiteral?: ReadonlySet<string>;
}

const identity = (text: string) => text;
const GLOB_ESCAPE = /[\\*?]/g;
const escapeGlob = (text: string) => text.replace(GLOB_ESCAPE, "\\$&");
const unescapeGlob = (text: string) => text.replace(/\\(.)/g, "$1");
const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

/**
Fills in `$NAME`, `${NAME}` and `$?`. A dollar that starts nothing stays as it
is. `wrap` is applied to every substituted value, which is how glob characters
in a value are kept from acting as a pattern.
*/
export function expandVariables(
  text: string,
  env: ExpandEnv,
  wrap: (value: string) => string = identity
): string {
  return text.replace(
    /\$(?:\{([A-Za-z_][A-Za-z0-9_]*)\}|([A-Za-z_][A-Za-z0-9_]*)|(\?))/g,
    (_match, braced?: string, plain?: string) => {
      const name = braced ?? plain;
      if (name === undefined) {
        return wrap(String(env.status));
      }
      return wrap(Object.hasOwn(env.vars, name) ? env.vars[name] : "");
    }
  );
}

function hasGlob(pattern: string): boolean {
  return /(^|[^\\])(\\\\)*[*?]/.test(pattern);
}

function patternToRegExp(pattern: string): RegExp {
  let source = "";
  for (let i = 0; i < pattern.length; i += 1) {
    const char = pattern[i];
    if (char === "\\") {
      i += 1;
      source += escapeRegExp(pattern[i]);
    } else if (char === "*") {
      source += ".*";
    } else if (char === "?") {
      source += ".";
    } else {
      source += escapeRegExp(char);
    }
  }
  return new RegExp(`^${source}$`);
}

/** Whether one name matches a pattern with `*`, `?` and backslash escapes. */
export function globMatch(pattern: string, name: string): boolean {
  return patternToRegExp(pattern).test(name);
}

const PATH_STARTS = new Set(["", ".", "..", "~"]);

function walk(
  prefix: string,
  parts: string[],
  list: ExpandEnv["list"]
): string[] {
  if (parts.length === 0) {
    return [prefix];
  }
  const [head, ...rest] = parts;
  const last = rest.length === 0;
  if (!hasGlob(head)) {
    const name = unescapeGlob(head);
    const found =
      PATH_STARTS.has(name) ||
      list(prefix).some((entry) => entry.name === name);
    return found ? walk(`${prefix}${name}${last ? "" : "/"}`, rest, list) : [];
  }
  return list(prefix)
    .filter(
      (entry) =>
        (last || entry.dir) &&
        (!entry.name.startsWith(".") || head.startsWith(".")) &&
        globMatch(head, entry.name)
    )
    .flatMap((entry) =>
      walk(`${prefix}${entry.name}${last ? "" : "/"}`, rest, list)
    );
}

function expandWord(word: Word, env: ExpandEnv): string[] {
  const raw = literalWord(word);
  if (word.parts.length === 1 && env.keepLiteral?.has(raw)) {
    return [raw];
  }
  const [first] = word.parts;
  const tilde = first.quote === "none" && /^~(\/|$)/.test(first.text);
  const home = env.vars.HOME ?? "~";
  const withHome = (text: string) =>
    tilde && text.startsWith("~") ? `${home}${text.slice(1)}` : text;
  let pattern = "";
  for (const part of word.parts) {
    if (part.quote === "single") {
      pattern += escapeGlob(part.text);
    } else if (part.quote === "double") {
      pattern += escapeGlob(expandVariables(part.text, env));
    } else {
      const segments = part.text.split(/(\$(?:\{[^}]*\}|\w+|\?))/);
      pattern += segments
        .map((piece, index) =>
          index % 2 === 1 ? expandVariables(piece, env, escapeGlob) : piece
        )
        .join("");
    }
  }
  if (pattern === "" && word.parts.every((part) => part.quote === "none")) {
    return [];
  }
  if (!hasGlob(pattern)) {
    return [withHome(unescapeGlob(pattern))];
  }
  const matches = walk("", pattern.split("/"), env.list);
  return matches.length > 0
    ? matches.sort().map(withHome)
    : [withHome(unescapeGlob(pattern))];
}

export function expandWords(words: Word[], env: ExpandEnv): string[] {
  return words.flatMap((word) => expandWord(word, env));
}
