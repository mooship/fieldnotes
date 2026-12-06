export type CommandGroup =
  | "Move around"
  | "Files"
  | "Text"
  | "Look"
  | "Shell"
  | "System"
  | "Play";

export interface CommandInfo {
  name: string;
  group: CommandGroup;
  usage: string;
  summary: string;
  details: string[];
  aliases?: string[];
  /** Built into the shell itself, which `type` and `which` report. */
  builtin?: boolean;
}

export const GROUPS: readonly CommandGroup[] = [
  "Move around",
  "Files",
  "Text",
  "Look",
  "Shell",
  "System",
  "Play",
];

export const COMMANDS: readonly CommandInfo[] = [
  {
    name: "pwd",
    group: "Move around",
    usage: "pwd",
    summary: "print the current folder",
    details: ["Prints the full path of the folder you are in."],
    builtin: true,
  },
  {
    name: "cd",
    group: "Move around",
    usage: "cd [folder]",
    summary: "change folder",
    details: [
      "Moves into a folder. With no argument, or with ~, it goes home.",
      "Use .. to go up one level and - to go back to the last folder.",
      "Folders: writing, pages, programs, feeds and notes.",
    ],
    builtin: true,
  },
  {
    name: "ls",
    group: "Move around",
    usage: "ls [-l] [-1] [path...]",
    summary: "list a folder",
    details: [
      "Lists what is in a folder, or the current one.",
      "-l shows dates and descriptions, -1 puts one name on each line.",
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
    name: "find",
    group: "Move around",
    usage: "find [path...] [-name pattern] [-type f|d]",
    summary: "look for files by name",
    details: [
      "Walks a folder and prints every path that matches.",
      "Quote the pattern so the shell leaves it alone: find . -name '*.md'.",
    ],
  },
  {
    name: "cat",
    group: "Files",
    usage: "cat [file...]",
    summary: "print a post or note, or open a page",
    details: [
      "A post or a note prints as text. The first post you read loads the text.",
      "A page, feed or program opens, as with open. With text piped in, cat passes it on.",
    ],
  },
  {
    name: "open",
    group: "Files",
    usage: "open <name>",
    summary: "open a program, post, page or feed",
    details: [
      "Opens it in the window behind this one, or in its own window.",
      "It finds the name in any folder: try open now.",
    ],
  },
  {
    name: "mkdir",
    group: "Files",
    usage: "mkdir [-p] <folder...>",
    summary: "make a folder in notes",
    details: [
      "Only ~/notes can be changed. -p makes the folders in between too.",
      "Everything in notes lives in memory and is gone when the page is.",
    ],
  },
  {
    name: "touch",
    group: "Files",
    usage: "touch <file...>",
    summary: "make an empty file in notes",
    details: ["Leaves a file that exists alone."],
  },
  {
    name: "rm",
    group: "Files",
    usage: "rm [-r] [-f] <path...>",
    summary: "remove files from notes",
    details: [
      "Only works inside ~/notes. -r removes a folder and what is in it.",
      "The rest of the site is read-only. Try anything dramatic at your own risk.",
    ],
  },
  {
    name: "cp",
    group: "Files",
    usage: "cp [-r] <source...> <target>",
    summary: "copy files into notes",
    details: [
      "Copies a file, or a folder with -r, to a new name or into a folder.",
      "Copying a post into notes gives you its text to keep.",
    ],
  },
  {
    name: "mv",
    group: "Files",
    usage: "mv <source...> <target>",
    summary: "move or rename a note",
    details: ["Only notes can move. Everything else is read-only."],
  },
  {
    name: "echo",
    group: "Text",
    usage: "echo [text...]",
    summary: "repeat text",
    details: [
      "Prints what you give it. Quotes keep spaces, $NAME fills in a variable.",
      "echo hello > notes/a.txt writes it to a file, and >> adds to one.",
    ],
    builtin: true,
  },
  {
    name: "grep",
    group: "Text",
    usage: "grep [-i] [-n] [-c] [-l] [-v] [-r] <pattern> [file...]",
    summary: "search for text",
    details: [
      "Prints the lines that match, in files or in text piped in.",
      "It reads posts too, so grep -i dinosaur writing/* is a search of the blog.",
      "-i ignores case, -n shows line numbers, -c counts, -l lists files, -v inverts, -r goes through folders.",
    ],
  },
  {
    name: "wc",
    group: "Text",
    usage: "wc [-l] [-w] [-c] [file...]",
    summary: "count lines, words and bytes",
    details: [
      "With no flag it prints all three. ls writing | wc -l counts posts.",
    ],
  },
  {
    name: "head",
    group: "Text",
    usage: "head [-n N] [file...]",
    summary: "the first lines of a file",
    details: [
      "Prints the first 10 lines, or N, of files or text piped in.",
      "For a page, program or feed it prints its name and description.",
    ],
  },
  {
    name: "tail",
    group: "Text",
    usage: "tail [-n N] [file...]",
    summary: "the last lines of a file",
    details: ["Prints the last 10 lines, or N, of files or text piped in."],
  },
  {
    name: "sort",
    group: "Text",
    usage: "sort [-r] [-n] [-u] [file...]",
    summary: "sort lines",
    details: ["-r reverses, -n sorts by number, -u drops repeats."],
  },
  {
    name: "uniq",
    group: "Text",
    usage: "uniq [-c] [file...]",
    summary: "collapse repeated lines",
    details: ["Joins lines that repeat next to each other. -c counts them."],
  },
  {
    name: "cut",
    group: "Text",
    usage: "cut -d <char> -f <list> [file...]",
    summary: "pick fields from each line",
    details: ["The list is numbers and ranges, such as 1,3 or 2-."],
  },
  {
    name: "tr",
    group: "Text",
    usage: "tr [-d] <set1> [set2]",
    summary: "swap or delete characters",
    details: [
      "Works on text piped in. Ranges such as a-z work, and so do [:lower:] and [:upper:].",
    ],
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
    name: "hostname",
    group: "Look",
    usage: "hostname",
    summary: "the name of this machine",
    details: ["It is petrichor, after the smell of rain on dry ground."],
  },
  {
    name: "uname",
    group: "Look",
    usage: "uname [-a] [-s] [-n] [-r] [-m]",
    summary: "which system this is",
    details: ["-a prints everything. The kernel is made up."],
  },
  {
    name: "ping",
    group: "Look",
    usage: "ping <host>",
    summary: "check that a host answers",
    details: ["This is a website with no network, but it will try."],
  },
  {
    name: "history",
    group: "Shell",
    usage: "history",
    summary: "commands from this visit",
    details: [
      "Kept in memory only, and gone when the page is closed.",
      "Up and Down arrows step through it, !! repeats the last command and !3 the third.",
    ],
    builtin: true,
  },
  {
    name: "alias",
    group: "Shell",
    usage: "alias [name=value...]",
    summary: "give a command another name",
    details: [
      "With no argument it lists your aliases. Aliases last until the page closes.",
    ],
    builtin: true,
  },
  {
    name: "unalias",
    group: "Shell",
    usage: "unalias [-a] <name...>",
    summary: "remove an alias",
    details: ["-a removes them all."],
    builtin: true,
  },
  {
    name: "export",
    group: "Shell",
    usage: "export [NAME=value...]",
    summary: "set a variable",
    details: [
      "NAME=value on its own does the same. Read one back with $NAME.",
      "$? is the exit status of the last command.",
    ],
    builtin: true,
  },
  {
    name: "unset",
    group: "Shell",
    usage: "unset <name...>",
    summary: "remove a variable",
    details: ["Forgets the variable."],
    builtin: true,
  },
  {
    name: "env",
    group: "Shell",
    usage: "env",
    summary: "list the variables",
    details: ["Prints every variable as NAME=value."],
  },
  {
    name: "printenv",
    group: "Shell",
    usage: "printenv [name]",
    summary: "print one variable",
    details: ["With no name it lists them all, like env."],
  },
  {
    name: "which",
    group: "Shell",
    usage: "which <command...>",
    summary: "where a command lives",
    details: ["Prints the path of a command, or says it is not found."],
  },
  {
    name: "type",
    group: "Shell",
    usage: "type <command...>",
    summary: "what kind of command a word is",
    details: ["Says whether it is an alias, a builtin or a program."],
    builtin: true,
  },
  {
    name: "clear",
    group: "Shell",
    usage: "clear",
    summary: "clear the screen",
    details: ["Ctrl+L does the same."],
  },
  {
    name: "exit",
    group: "Shell",
    usage: "exit",
    summary: "close the Terminal",
    details: [
      "Says logout and closes this window. Open it again from the Menu.",
    ],
    builtin: true,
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
    name: "sound",
    group: "System",
    usage: "sound on|off",
    summary: "switch sounds",
    details: ["The same switch as the one in the panel. Off until you ask."],
  },
  {
    name: "sudo",
    group: "System",
    usage: "sudo rm <path...>",
    summary: "do something as the boss",
    details: ["Only rm gets this far, and only because it is funny."],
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

/**
The nearest command name, or nothing when every name is too far off. When two
names are as close, the one that starts with the same letter wins, because a
typo seldom changes the first letter.
*/
export function closestCommand(word: string): string | undefined {
  let best: string | undefined;
  let bestScore = (MAX_SUGGESTION_DISTANCE + 1) * 2;
  for (const name of COMMAND_NAMES) {
    const distance = editDistance(word, name);
    const score = distance * 2 + (name[0] === word[0] ? 0 : 1);
    if (distance <= MAX_SUGGESTION_DISTANCE && score < bestScore) {
      best = name;
      bestScore = score;
    }
  }
  return best;
}
