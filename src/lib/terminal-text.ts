/** Pure text tools for the shell. Each works on lines of text and knows nothing of files or pipes. */

export interface GrepHit {
  number: number;
  text: string;
  ranges: [number, number][];
}

/** The pattern as a global regular expression, or nothing when it is not a valid one. */
export function compileGrep(
  pattern: string,
  ignoreCase: boolean
): RegExp | undefined {
  try {
    return new RegExp(pattern, ignoreCase ? "gi" : "g");
  } catch {
    return undefined;
  }
}

export function grepLines(
  lines: string[],
  regex: RegExp,
  invert: boolean
): GrepHit[] {
  const hits: GrepHit[] = [];
  lines.forEach((text, index) => {
    const found = [...text.matchAll(regex)];
    if (found.length > 0 === invert) {
      return;
    }
    const ranges = invert
      ? []
      : found
          .filter((match) => match[0].length > 0)
          .map((match): [number, number] => [
            match.index,
            match.index + match[0].length,
          ]);
    hits.push({ number: index + 1, text, ranges });
  });
  return hits;
}

const encoder = new TextEncoder();

export function wordCounts(lines: string[]) {
  return {
    lines: lines.length,
    words: lines.reduce(
      (sum, line) => sum + line.split(/\s+/).filter(Boolean).length,
      0
    ),
    bytes: lines.reduce(
      (sum, line) => sum + encoder.encode(line).length + 1,
      0
    ),
  };
}

export const headLines = (lines: string[], count: number): string[] =>
  lines.slice(0, count);

export const tailLines = (lines: string[], count: number): string[] =>
  lines.slice(Math.max(0, lines.length - count));

export interface SortOptions {
  reverse?: boolean;
  numeric?: boolean;
  unique?: boolean;
}

function leadingNumber(line: string): number {
  const value = Number.parseFloat(line.trim());
  return Number.isNaN(value) ? 0 : value;
}

export function sortLines(lines: string[], options: SortOptions): string[] {
  const sorted = [...lines].sort((a, b) => {
    const order = options.numeric
      ? leadingNumber(a) - leadingNumber(b)
      : Number(a > b) - Number(a < b);
    return options.reverse ? -order : order;
  });
  return options.unique
    ? sorted.filter((line, index) => index === 0 || line !== sorted[index - 1])
    : sorted;
}

export function uniqLines(lines: string[], count: boolean): string[] {
  const groups: { line: string; times: number }[] = [];
  for (const line of lines) {
    const last = groups.at(-1);
    if (last?.line === line) {
      last.times += 1;
    } else {
      groups.push({ line, times: 1 });
    }
  }
  return groups.map(({ line, times }) =>
    count ? `${String(times).padStart(4)} ${line}` : line
  );
}

type FieldRange = [number, number];

/** `1,3-4`, `2-` and `-2` as inclusive ranges, or nothing when the list is malformed. */
export function parseFieldList(spec: string): FieldRange[] | undefined {
  const ranges: FieldRange[] = [];
  for (const item of spec.split(",")) {
    const single = /^(\d+)$/.exec(item);
    const span = /^(\d*)-(\d*)$/.exec(item);
    if (single) {
      ranges.push([Number(single[1]), Number(single[1])]);
    } else if (span && (span[1] || span[2])) {
      ranges.push([
        span[1] ? Number(span[1]) : 1,
        span[2] ? Number(span[2]) : Number.POSITIVE_INFINITY,
      ]);
    } else {
      return undefined;
    }
  }
  return ranges.every(([from, to]) => from >= 1 && from <= to)
    ? ranges
    : undefined;
}

export function cutLine(
  line: string,
  delimiter: string,
  ranges: FieldRange[]
): string {
  if (!line.includes(delimiter)) {
    return line;
  }
  return line
    .split(delimiter)
    .filter((_, index) =>
      ranges.some(([from, to]) => index + 1 >= from && index + 1 <= to)
    )
    .join(delimiter);
}

function expandSet(set: string): string[] {
  const text = set.replace("[:lower:]", "a-z").replace("[:upper:]", "A-Z");
  const chars = [...text];
  const out: string[] = [];
  for (let i = 0; i < chars.length; i += 1) {
    if (chars[i + 1] === "-" && i + 2 < chars.length) {
      const from = chars[i].codePointAt(0) as number;
      const to = chars[i + 2].codePointAt(0) as number;
      for (let code = from; code <= to; code += 1) {
        out.push(String.fromCodePoint(code));
      }
      i += 2;
    } else {
      out.push(chars[i]);
    }
  }
  return out;
}

/** `tr`: swaps each character of `from` for the one in the same place in `to`, or deletes them. */
export function translate(
  text: string,
  from: string,
  to: string,
  remove: boolean
): string {
  const source = expandSet(from);
  const target = expandSet(to);
  return [...text]
    .flatMap((char) => {
      const index = source.indexOf(char);
      if (index === -1) {
        return [char];
      }
      if (remove) {
        return [];
      }
      return [target[Math.min(index, target.length - 1)] ?? char];
    })
    .join("");
}
