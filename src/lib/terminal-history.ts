export type HistoryResult =
  | { ok: true; line: string; changed: boolean }
  | { ok: false; error: string };

export const MAX_HISTORY = 500;
export const MAX_LINE_LENGTH = 4096;
export const LINE_TOO_LONG = `line too long (the limit is ${MAX_LINE_LENGTH} characters)`;

const EVENT = /^(!|-\d+|\d+|[A-Za-z][^\s;|&<>'"]*)/;

function find(designator: string, history: string[]): string | undefined {
  if (designator === "!") {
    return history.at(-1);
  }
  if (/^-?\d+$/.test(designator)) {
    const number = Number(designator);
    return number < 0 ? history[history.length + number] : history[number - 1];
  }
  return history.findLast((entry) => entry.startsWith(designator));
}

/**
Replaces `!!`, `!n`, `!-n` and `!text` with the earlier command they name.
Single quotes and a backslash switch it off, as in a real shell.
*/
export function expandHistory(line: string, history: string[]): HistoryResult {
  let out = "";
  let changed = false;
  let inSingle = false;
  let i = 0;
  while (i < line.length) {
    const char = line[i];
    if (char === "\\") {
      out += line.slice(i, i + 2);
      i += 2;
    } else if (char === "'") {
      inSingle = !inSingle;
      out += char;
      i += 1;
    } else if (char === "!" && !inSingle) {
      const designator = EVENT.exec(line.slice(i + 1))?.[0];
      if (designator === undefined) {
        out += char;
        i += 1;
        continue;
      }
      const found = find(designator, history);
      if (found === undefined) {
        return { ok: false, error: `!${designator}: event not found` };
      }
      out += found;
      changed = true;
      i += 1 + designator.length;
    } else {
      out += char;
      i += 1;
    }
  }
  return { ok: true, line: out, changed };
}
