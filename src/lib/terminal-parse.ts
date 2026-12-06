/** How a piece of a word was written, which decides what the shell may expand in it. */
export type Quote = "none" | "double" | "single";

export interface WordPart {
  text: string;
  quote: Quote;
}

export interface Word {
  parts: WordPart[];
}

export interface Redirect {
  op: ">" | ">>";
  target: Word;
}

export interface Command {
  words: Word[];
  redirects: Redirect[];
}

export type Connector = ";" | "&&" | "||";

/** One pipeline and the operator that decides whether it runs after the one before. */
export interface ListItem {
  connector: Connector;
  pipeline: Command[];
}

export type ParseResult =
  | { ok: true; items: ListItem[] }
  | { ok: false; error: string };

type Operator = Connector | "|" | ">" | ">>";

type Token = { kind: "word"; word: Word } | { kind: "op"; op: Operator };

type TokenResult = { ok: true; tokens: Token[] } | { ok: false; error: string };

export function literalWord(word: Word): string {
  return word.parts.map((part) => part.text).join("");
}

const SEPARATORS: ReadonlySet<Operator> = new Set([";", "&&", "||", "|"]);
const BLANK = /[ \t]/;
const ESCAPABLE_IN_DOUBLE = new Set(['"', "\\", "$", "`"]);

function tokenise(input: string): TokenResult {
  const tokens: Token[] = [];
  let parts: WordPart[] = [];
  let bare = "";
  let inWord = false;
  const closeBare = () => {
    if (bare) {
      parts.push({ text: bare, quote: "none" });
      bare = "";
    }
  };
  const flush = () => {
    closeBare();
    if (inWord) {
      tokens.push({ kind: "word", word: { parts } });
      parts = [];
      inWord = false;
    }
  };
  const operator = (op: Operator) => {
    flush();
    tokens.push({ kind: "op", op });
  };
  let i = 0;
  while (i < input.length) {
    const char = input[i];
    if (BLANK.test(char)) {
      flush();
    } else if (char === "#" && !inWord) {
      break;
    } else if (char === ";") {
      operator(";");
    } else if (char === "|") {
      const double = input[i + 1] === "|";
      operator(double ? "||" : "|");
      i += double ? 1 : 0;
    } else if (char === "&") {
      if (input[i + 1] !== "&") {
        return {
          ok: false,
          error:
            "syntax error near unexpected token `&' (background jobs are not supported)",
        };
      }
      operator("&&");
      i += 1;
    } else if (char === ">") {
      const double = input[i + 1] === ">";
      operator(double ? ">>" : ">");
      i += double ? 1 : 0;
    } else if (char === "\\") {
      if (i + 1 >= input.length) {
        return { ok: false, error: "unexpected EOF after a backslash" };
      }
      closeBare();
      parts.push({ text: input[i + 1], quote: "single" });
      inWord = true;
      i += 1;
    } else if (char === "'") {
      const end = input.indexOf("'", i + 1);
      if (end === -1) {
        return {
          ok: false,
          error: "unexpected EOF while looking for matching `''",
        };
      }
      closeBare();
      parts.push({ text: input.slice(i + 1, end), quote: "single" });
      inWord = true;
      i = end;
    } else if (char === '"') {
      closeBare();
      inWord = true;
      let text = "";
      let closed = false;
      i += 1;
      while (i < input.length) {
        const inner = input[i];
        if (inner === '"') {
          closed = true;
          break;
        }
        const next = input[i + 1];
        if (
          inner === "\\" &&
          next !== undefined &&
          ESCAPABLE_IN_DOUBLE.has(next)
        ) {
          if (next === "$" || next === "`") {
            parts.push({ text, quote: "double" });
            parts.push({ text: next, quote: "single" });
            text = "";
          } else {
            text += next;
          }
          i += 2;
        } else {
          text += inner;
          i += 1;
        }
      }
      if (!closed) {
        return {
          ok: false,
          error: "unexpected EOF while looking for matching `\"'",
        };
      }
      parts.push({ text, quote: "double" });
    } else {
      bare += char;
      inWord = true;
    }
    i += 1;
  }
  flush();
  return { ok: true, tokens };
}

/** Swaps a command word for what its alias says, without letting an alias expand itself. */
function expandAliases(
  tokens: Token[],
  aliases: Record<string, string>,
  seen: ReadonlySet<string>
): TokenResult {
  const out: Token[] = [];
  let commandPosition = true;
  for (const token of tokens) {
    if (token.kind === "word" && commandPosition) {
      const [part] = token.word.parts;
      const name = token.word.parts.length === 1 ? part.text : "";
      if (
        part.quote === "none" &&
        Object.hasOwn(aliases, name) &&
        !seen.has(name)
      ) {
        const inner = tokenise(aliases[name]);
        if (!inner.ok) {
          return inner;
        }
        const expanded = expandAliases(
          inner.tokens,
          aliases,
          new Set([...seen, name])
        );
        if (!expanded.ok) {
          return expanded;
        }
        out.push(...expanded.tokens);
        const last = out.at(-1);
        commandPosition =
          last === undefined || (last.kind === "op" && SEPARATORS.has(last.op));
        continue;
      }
    }
    out.push(token);
    commandPosition = token.kind === "op" && SEPARATORS.has(token.op);
  }
  return { ok: true, tokens: out };
}

const near = (token: string): ParseResult => ({
  ok: false,
  error: `syntax error near unexpected token \`${token}'`,
});

export function parse(
  input: string,
  aliases: Record<string, string>
): ParseResult {
  const lexed = tokenise(input);
  if (!lexed.ok) {
    return lexed;
  }
  const expanded = expandAliases(lexed.tokens, aliases, new Set());
  if (!expanded.ok) {
    return expanded;
  }
  const items: ListItem[] = [];
  let connector: Connector = ";";
  let pipeline: Command[] = [];
  let command: Command = { words: [], redirects: [] };
  let redirect: ">" | ">>" | undefined;
  let dangling = false;
  const empty = () => command.words.length === 0 && !command.redirects.length;
  for (const token of expanded.tokens) {
    if (token.kind === "word") {
      if (redirect) {
        command.redirects.push({ op: redirect, target: token.word });
        redirect = undefined;
      } else {
        command.words.push(token.word);
      }
      dangling = false;
      continue;
    }
    const { op } = token;
    if (redirect) {
      return near(op);
    }
    if (op === ">" || op === ">>") {
      redirect = op;
      dangling = false;
      continue;
    }
    if (empty()) {
      return near(op);
    }
    pipeline.push(command);
    command = { words: [], redirects: [] };
    if (op === "|") {
      dangling = true;
      continue;
    }
    items.push({ connector, pipeline });
    pipeline = [];
    connector = op;
    dangling = op !== ";";
  }
  if (redirect) {
    return near("newline");
  }
  if (!empty()) {
    pipeline.push(command);
    items.push({ connector, pipeline });
  } else if (dangling) {
    return { ok: false, error: "syntax error: unexpected end of file" };
  }
  return { ok: true, items };
}
