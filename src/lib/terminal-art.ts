import { type Line, PROMPT_USER, seg } from "./terminal-output";

export interface BannerInfo {
  uptime: string;
  programs: number;
  posts: number;
  columns: number;
}

export const WIDE_BANNER_COLUMNS = 54;

const RAINDROP = [
  "    /\\    ",
  "   /  \\   ",
  "  /    \\  ",
  " |      | ",
  " |      | ",
  "  \\    /  ",
  "   '--'   ",
];

export const FORTUNES: readonly string[] = [
  "The smell of rain is the ground saying hello.",
  "A build that passes first time is a rumour.",
  "Small commits, small regrets.",
  "Everything is cached until it matters.",
  "Someone, somewhere, is reading a man page for fun.",
  "The best code is the code that stays deleted.",
  "Sit with the failing test. It is trying to help.",
  "Rain on a tin roof beats any playlist.",
  "The semicolon forgave you before you noticed.",
];

export function fortune(index: number): string {
  return FORTUNES[index % FORTUNES.length];
}

const swatches: Line = [
  seg("███", "ok", true),
  seg("███", "accent", true),
  seg("███", "dir", true),
  seg("███", "error", true),
];

/**
The welcome block. Wide terminals put the raindrop beside the details, narrow
ones stack them. The drawing is hidden from assistive technology and a hidden
line of text stands in for it.
*/
export function bannerLines(info: BannerInfo): Line[] {
  const key = (name: string) => seg(name.padEnd(9), "key");
  const details: Line[] = [
    [seg(PROMPT_USER, "prompt")],
    [seg("-".repeat(PROMPT_USER.length), "dim")],
    [key("OS"), seg("Petrichor")],
    [key("Host"), seg("timothybrits.co.za")],
    [key("Shell"), seg("petrichor-sh")],
    [key("Uptime"), seg(info.uptime)],
    [key("Stack"), seg("Astro on Cloudflare Workers")],
    [key("Programs"), seg(String(info.programs))],
    [key("Posts"), seg(String(info.posts))],
    swatches,
  ];
  const label: Line = [seg("Petrichor logo, a raindrop.", "sr")];
  const art = RAINDROP.map((row) => seg(row, "art", true));
  if (info.columns < WIDE_BANNER_COLUMNS) {
    return [label, ...art.map((part) => [part]), ...details];
  }

  const blankArt = seg(" ".repeat(RAINDROP[0].length), "art", true);
  return [
    label,
    ...Array.from({ length: details.length }, (_, index) => [
      art[index] ?? blankArt,
      seg("  "),
      ...details[index],
    ]),
  ];
}

export function wrapText(text: string, width: number): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    let rest = word;
    while (rest.length > width) {
      if (current) {
        lines.push(current);
        current = "";
      }
      lines.push(rest.slice(0, width));
      rest = rest.slice(width);
    }
    if (current && current.length + 1 + rest.length > width) {
      lines.push(current);
      current = rest;
    } else {
      current = current ? `${current} ${rest}` : rest;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

const SAYER = [
  "      \\",
  "       \\    /\\",
  "           /  \\",
  "          | oo |",
  "          |  - |",
  "           \\__/",
];

/** A speech bubble with the raindrop under it. An empty text says something about rain. */
export function cowsayLines(text: string, columns: number): Line[] {
  const width = Math.min(30, Math.max(12, columns - 6));
  const words = wrapText(text.trim() || "Mm, petrichor.", width);
  const inner = Math.max(...words.map((row) => row.length));
  const edges = (index: number) => {
    if (words.length === 1) {
      return ["< ", " >"];
    }
    if (index === 0) {
      return ["/ ", " \\"];
    }
    if (index === words.length - 1) {
      return ["\\ ", " /"];
    }
    return ["| ", " |"];
  };
  const border = (mark: string) => [
    seg(` ${mark.repeat(inner + 2)}`, "dim", true),
  ];
  return [
    border("_"),
    ...words.map((row, index): Line => {
      const [left, right] = edges(index);
      return [
        seg(left, "dim", true),
        seg(row.padEnd(inner)),
        seg(right, "dim", true),
      ];
    }),
    border("-"),
    ...SAYER.map((row) => [seg(row, "art", true)]),
  ];
}

export interface RainOptions {
  columns: number;
  rows: number;
  count: number;
  seed: number;
}

/** Frames of falling drops. The same seed always gives the same rain. */
export function rainFrames(options: RainOptions): Line[][] {
  const width = Math.min(60, Math.max(12, options.columns));
  let state = options.seed >>> 0;
  const next = (limit: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state % limit;
  };
  const drops = Array.from({ length: Math.floor(width / 3) }, () => ({
    x: next(width),
    y: next(options.rows),
  }));
  return Array.from({ length: options.count }, (_, frame) => {
    const grid = Array.from({ length: options.rows }, () =>
      Array.from({ length: width }, () => " ")
    );
    for (const drop of drops) {
      const y = (drop.y + frame) % options.rows;
      grid[y][drop.x] = y === options.rows - 1 ? "." : "|";
    }
    return grid.map((row) => [seg(row.join(""), "rain")]);
  });
}
