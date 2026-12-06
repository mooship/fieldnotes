import {
  createSession,
  runCommand,
  type TerminalContext,
  type TerminalEnv,
  type TerminalResult,
  type TerminalSession,
} from "../lib/terminal";
import { lineText } from "../lib/terminal-output";

export const ctx: TerminalContext = {
  windows: [
    { id: "terminal", description: "Type commands to find your way round" },
    { id: "files", description: "Browse the site like a folder" },
    { id: "music", description: "Quiet synth loops, off until you ask" },
  ],
  pages: [
    { name: "now", path: "/now", description: "what I am up to" },
    { name: "work", path: "/work", description: "the condensed cv" },
  ],
  posts: [
    {
      slug: "hello-world",
      title: "Hello world",
      date: "1 Jan 2026",
      description: "A first post",
    },
    {
      slug: "turning-28",
      title: "Turning 28",
      date: "2 Feb 2026",
      description: "A birthday",
    },
  ],
  feeds: [
    { name: "rss.xml", path: "/rss.xml", description: "an RSS feed" },
    { name: "feed.json", path: "/feed.json", description: "a JSON feed" },
  ],
  projects: [
    {
      name: "mapcairn",
      url: "https://example.org/mapcairn",
      description: "Maps for the public.",
    },
  ],
};

export const env: TerminalEnv = {
  now: Date.UTC(2026, 11, 6, 9, 3, 7),
  startedAt: Date.UTC(2026, 11, 6, 9, 0, 0),
  reducedMotion: false,
  seed: 3,
  columns: 80,
};

export const texts: Record<string, string> = {
  "hello-world":
    "Hello world\n1 Jan 2026\n\nA first post about Dinosaurs.\nSecond line.\nThird line.",
  "turning-28":
    "Turning 28\n2 Feb 2026\n\nA birthday with cake.\nNo dinosaur here, honest.",
};

export interface Shell {
  session: TerminalSession;
  run: (input: string, override?: Partial<TerminalEnv>) => TerminalResult;
  text: (input: string) => string;
}

/** A fresh shell over the fixture site. Every call gets its own session, so tests never share state. */
export function shell(
  options: { cwd?: string; loaded?: boolean; history?: string[] } = {}
): Shell {
  const session = createSession();
  session.cwd = options.cwd ?? "~";
  session.history = options.history ?? [];
  if (options.loaded !== false) {
    session.texts = texts;
  }
  const run = (input: string, override: Partial<TerminalEnv> = {}) =>
    runCommand(input, ctx, session, { ...env, ...override });
  return {
    session,
    run,
    text: (input) => run(input).lines.map(lineText).join("\n"),
  };
}
