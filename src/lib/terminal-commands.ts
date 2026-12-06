export type CommandGroup = "Move around" | "Look" | "Play" | "System";

export interface CommandInfo {
  name: string;
  group: CommandGroup;
  usage: string;
  summary: string;
  details: string[];
  aliases?: string[];
}

export const GROUPS: readonly CommandGroup[] = [
  "Move around",
  "Look",
  "Play",
  "System",
];

export const COMMANDS: readonly CommandInfo[] = [
  {
    name: "pwd",
    group: "Move around",
    usage: "pwd",
    summary: "print the current folder",
    details: ["Prints the full path of the folder you are in."],
  },
  {
    name: "cd",
    group: "Move around",
    usage: "cd [folder]",
    summary: "change folder",
    details: [
      "Moves into a folder. With no argument, or with ~, it goes home.",
      "Use .. to go up one level. Folders: writing, pages, programs, feeds.",
    ],
  },
  {
    name: "ls",
    group: "Move around",
    usage: "ls [-l] [path]",
    summary: "list a folder",
    details: [
      "Lists what is in a folder, or the current one.",
      "-l shows dates and descriptions.",
    ],
  },
  {
    name: "tree",
    group: "Move around",
    usage: "tree [path]",
    summary: "draw the whole site as a tree",
    details: ["Shows every folder and file below a path."],
  },
  {
    name: "cat",
    group: "Move around",
    usage: "cat <name>",
    summary: "read a post, page or feed",
    details: [
      "Opens a post, page or feed in the window behind this one.",
      "A program opens in its own window.",
    ],
  },
  {
    name: "open",
    group: "Move around",
    usage: "open <name>",
    summary: "open a program, post, page or feed",
    details: ["Like cat, and it finds the name in any folder: try open now."],
  },
  {
    name: "head",
    group: "Move around",
    usage: "head <post>",
    summary: "peek at a post without leaving",
    details: ["Prints a post's title, date and description."],
  },
  {
    name: "help",
    group: "Look",
    usage: "help",
    summary: "this list",
    details: ["Lists every command, grouped. Try man <command> for more."],
  },
  {
    name: "man",
    group: "Look",
    usage: "man <command>",
    summary: "a short manual for a command",
    details: ["Prints the usage and a few lines about one command."],
  },
  {
    name: "whoami",
    group: "Look",
    usage: "whoami",
    summary: "who you are, and whose place this is",
    details: ["Answers both halves."],
  },
  {
    name: "about",
    group: "Look",
    usage: "about",
    summary: "who runs this place",
    details: ["A few lines about the author, with a pointer to open now."],
  },
  {
    name: "neofetch",
    group: "Look",
    usage: "neofetch",
    summary: "system summary with the logo",
    details: ["Prints the welcome banner again. fetch is a shorter name."],
    aliases: ["fetch"],
  },
  {
    name: "date",
    group: "Look",
    usage: "date",
    summary: "the date and time",
    details: ["Prints the current date and time in UTC."],
  },
  {
    name: "uptime",
    group: "Look",
    usage: "uptime",
    summary: "how long this page has been open",
    details: ["Counts from when the page loaded."],
  },
  {
    name: "history",
    group: "Look",
    usage: "history",
    summary: "commands from this visit",
    details: [
      "Kept in memory only, and gone when the page is closed.",
      "Up and Down arrows step through it.",
    ],
  },
  {
    name: "fortune",
    group: "Play",
    usage: "fortune",
    summary: "a short saying",
    details: ["Picks one of a handful of one-liners."],
  },
  {
    name: "cowsay",
    group: "Play",
    usage: "cowsay <text>",
    summary: "have the raindrop say something",
    details: ["The cow is out in the rain, so the raindrop answers instead."],
  },
  {
    name: "rain",
    group: "Play",
    usage: "rain",
    summary: "a few seconds of ASCII rain",
    details: [
      "Press any key or Ctrl+C to stop it early.",
      "Skipped when your system asks for reduced motion.",
    ],
  },
  {
    name: "petal",
    group: "System",
    usage: "petal list | install <name> | search <word> | update",
    summary: "a tiny package manager for this site",
    details: [
      "list shows the projects, pages and programs as packages.",
      "install opens one, search filters them, update shows the newest post.",
    ],
  },
  {
    name: "echo",
    group: "System",
    usage: "echo <text>",
    summary: "repeat text",
    details: ["Prints what you give it."],
  },
  {
    name: "sound",
    group: "System",
    usage: "sound on|off",
    summary: "switch sounds",
    details: ["The same switch as the one in the panel. Off until you ask."],
  },
  {
    name: "clear",
    group: "System",
    usage: "clear",
    summary: "clear the screen",
    details: ["Ctrl+L does the same."],
  },
];

export const COMMAND_NAMES: readonly string[] = COMMANDS.flatMap((command) => [
  command.name,
  ...(command.aliases ?? []),
]);

/** Words that work but stay out of help, man and typo suggestions. Tab still finishes them. */
export const HIDDEN_COMMAND_NAMES: readonly string[] = [
  "bed",
  "couch",
  "mico",
  "pet",
  "sit",
  "treat",
];

export function findCommand(name: string): CommandInfo | undefined {
  return COMMANDS.find(
    (command) => command.name === name || command.aliases?.includes(name)
  );
}

export function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row.push(
        Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + cost)
      );
    }
    previous = row;
  }
  return previous[b.length];
}

const MAX_SUGGESTION_DISTANCE = 2;

/** The nearest command name, or nothing when every name is too far off. */
export function closestCommand(word: string): string | undefined {
  let best: string | undefined;
  let bestDistance = MAX_SUGGESTION_DISTANCE + 1;
  for (const name of COMMAND_NAMES) {
    const distance = editDistance(word, name);
    if (distance < bestDistance) {
      best = name;
      bestDistance = distance;
    }
  }
  return best;
}
