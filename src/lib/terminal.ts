export interface TerminalContext {
  windows: string[];
  pages: { name: string; path: string; description: string }[];
  posts: { slug: string; title: string; date: string }[];
}

export type TerminalAction =
  | { type: "clear" }
  | { type: "open-window"; id: string }
  | { type: "navigate"; path: string }
  | { type: "sound"; enabled: boolean };

export interface TerminalResult {
  lines: string[];
  action?: TerminalAction;
}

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

const HELP = [
  "Commands:",
  "  help            this list",
  "  whoami, about   who runs this place",
  "  ls [folder]     writing, pages, programs",
  "  cat <name>      open a post or page",
  "  open <name>     open a program, post or page",
  "  echo <text>     repeat text",
  "  sound on|off    switch sounds",
  "  clear           clear the screen",
  "There are other things to type, if you know your games.",
];

function findPost(ctx: TerminalContext, name: string) {
  const slug = name.replace(/\.md$/, "");
  return ctx.posts.find((post) => post.slug === slug);
}

export function runCommand(
  input: string,
  ctx: TerminalContext
): TerminalResult {
  const collapsed = input.trim().replace(/\s+/g, " ");
  if (!collapsed) {
    return { lines: [] };
  }
  const lower = collapsed.toLowerCase();
  const cheat = CHEATS[lower];
  if (cheat) {
    return { lines: cheat };
  }
  const [command, ...args] = lower.split(" ");
  const arg = args.join(" ");

  switch (command) {
    case "help":
      return { lines: HELP };
    case "whoami":
      return { lines: ["Timothy Brits, software developer."] };
    case "about":
      return {
        lines: [
          "Timothy Brits is a software developer in Pretoria, South Africa.",
          "Try `ls writing` or `open now`.",
        ],
      };
    case "ls":
      if (!arg) {
        return { lines: ["writing/", "pages/", "programs/"] };
      }
      if (arg === "writing") {
        return {
          lines: ctx.posts.map((post) => `${post.slug}.md  ${post.date}`),
        };
      }
      if (arg === "pages") {
        return {
          lines: ctx.pages.map((page) => `${page.name}  ${page.description}`),
        };
      }
      if (arg === "programs") {
        return { lines: ctx.windows.map((id) => `${id}.exe`) };
      }
      return { lines: [`No such folder: ${arg}`] };
    case "cat": {
      if (!arg) {
        return { lines: ["Usage: cat <name>"] };
      }
      const post = findPost(ctx, arg);
      if (post) {
        return {
          lines: [`Opening ${post.title}...`],
          action: { type: "navigate", path: `/blog/${post.slug}` },
        };
      }
      const page = ctx.pages.find((item) => item.name === arg);
      if (page) {
        return {
          lines: [`Opening ${page.name}...`],
          action: { type: "navigate", path: page.path },
        };
      }
      return { lines: [`No such file: ${arg}`] };
    }
    case "open": {
      if (!arg) {
        return { lines: ["Usage: open <name>"] };
      }
      const id = arg.replace(/\.exe$/, "");
      if (ctx.windows.includes(id)) {
        return {
          lines: [`Opening ${id}...`],
          action: { type: "open-window", id },
        };
      }
      const post = findPost(ctx, arg);
      const page = ctx.pages.find((item) => item.name === arg);
      if (post || page) {
        return runCommand(`cat ${arg}`, ctx);
      }
      return { lines: [`Cannot open: ${arg}`] };
    }
    case "echo":
      return { lines: [collapsed.slice(5)] };
    case "clear":
      return { lines: [], action: { type: "clear" } };
    case "sound":
      if (arg === "on" || arg === "off") {
        return {
          lines: [`Sound ${arg}.`],
          action: { type: "sound", enabled: arg === "on" },
        };
      }
      return { lines: ["Usage: sound on|off"] };
    case "sudo":
      return {
        lines: ["Nice try. This incident will be reported to nobody."],
      };
    default:
      return { lines: [`${command}: command not found. Try help.`] };
  }
}
