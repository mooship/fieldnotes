export type SegmentStyle =
  | "prompt"
  | "dir"
  | "file"
  | "exec"
  | "accent"
  | "key"
  | "dim"
  | "error"
  | "ok"
  | "art"
  | "rain"
  | "sr";

/**
A run of text with a style name. `hidden` marks decoration that assistive
technology should skip. The style is a class suffix, never a colour.
*/
export interface Segment {
  text: string;
  style?: SegmentStyle;
  hidden?: boolean;
}

export type Line = Segment[];

export const PROMPT_USER = "visitor@petrichor";

export function seg(
  text: string,
  style?: SegmentStyle,
  hidden?: boolean
): Segment {
  const segment: Segment = { text };
  if (style) {
    segment.style = style;
  }
  if (hidden) {
    segment.hidden = true;
  }
  return segment;
}

export function plain(text: string): Line {
  return [seg(text)];
}

export function blank(): Line {
  return [];
}

export function promptText(cwd: string): string {
  return `${PROMPT_USER}:${cwd}$`;
}

/** The prompt followed by what was typed, as the log echoes a command. */
export function echoLine(cwd: string, typed: string): Line {
  return [seg(promptText(cwd), "prompt", true), seg(` ${typed}`)];
}

/** The text a screen reader would read: hidden and decorative parts left out. */
export function spokenText(line: Line): string {
  return line
    .filter((segment) => !segment.hidden)
    .map((segment) => segment.text)
    .join("");
}

export function lineText(line: Line): string {
  return line.map((segment) => segment.text).join("");
}

const PADDED_KEY = /^\s*\S+\s+$/;

/**
How many characters a wrapped line hangs by: the width of a leading padded key
(a command name in `help`, a label in the banner) that has text after it.
Anything else wraps to the left edge.
*/
export function hangColumns(line: Line): number {
  const [first, second] = line;
  if (first?.style === "key" && second && PADDED_KEY.test(first.text)) {
    return first.text.length;
  }
  return 0;
}
