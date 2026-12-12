/**
Increments and persists a per-`sessionStorage`-key counter, returning the
new count. Used to vary easter-egg messages (e.g. the 404 page) across
repeat interactions within a browser session.
*/
export function incrementSessionCount(key: string): number {
  const count = Number(sessionStorage.getItem(key) ?? "0") + 1;
  sessionStorage.setItem(key, String(count));
  return count;
}

/**
Picks the message for the nth visit (1-based). Visits past the end of the list
keep getting the last message, so the tone can escalate and then settle.
*/
export function pickMessage(visits: number, messages: readonly string[]) {
  return messages[Math.min(Math.max(visits, 1), messages.length) - 1];
}

/**
Steps a key sequence matcher. Returns the new progress through `target`: it
advances on the next expected key, and after a wrong key keeps the longest run
of recent keys that still starts the target (so up, up, up, down still counts
towards the Konami code), dropping to 0 when none does. A bare modifier key
changes nothing, so a capital letter does not break the sequence.
*/
export function advanceSequence(
  progress: number,
  key: string,
  target: readonly string[]
): number {
  if (key === "Shift") return progress;
  const lower = key.toLowerCase();
  for (let next = progress + 1; next > 0; next--) {
    const from = progress + 1 - next;
    if (
      target[next - 1] === lower &&
      target.slice(0, next - 1).every((k, i) => k === target[from + i])
    ) {
      return next;
    }
  }
  return 0;
}

/** The Konami code, as `advanceSequence` compares keys: in lower case. */
export const KONAMI = [
  "arrowup",
  "arrowup",
  "arrowdown",
  "arrowdown",
  "arrowleft",
  "arrowright",
  "arrowleft",
  "arrowright",
  "b",
  "a",
] as const;

/** True when keystrokes are going into a field rather than the page. */
export function isTypingTarget(
  target: { tagName?: string; isContentEditable?: boolean } | null
): boolean {
  if (!target) return false;
  return (
    target.isContentEditable === true ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName ?? "")
  );
}

/** Jacaranda blooms in Pretoria through October and November. */
export function isJacarandaSeason(date: Date): boolean {
  return [9, 10].includes(date.getMonth());
}

export interface Petal {
  /** Horizontal start, in vw. */
  left: number;
  /** Sideways drift over the fall, in vw. */
  drift: number;
  /** Seconds before the petal starts falling. */
  delay: number;
  /** Seconds to fall the full height. */
  duration: number;
  /** Petal length in px. */
  size: number;
}

/** The whole fall lasts no longer than this, so it needs no pause control (WCAG 2.2.2). */
export const PETAL_PASS_SECONDS = 5;

/**
Lays out petal `index` of `count` for one short pass. Deterministic, so the
spread is even and testable: columns are spaced across the width, and the
other values cycle through small co-prime sets so no two neighbours move alike.
Every petal has landed by PETAL_PASS_SECONDS.
*/
export function petal(index: number, count: number): Petal {
  return {
    left: ((index + 0.5) / count) * 100,
    drift: ((index * 7) % 11) - 5,
    delay: ((index * 3) % 7) * 0.2,
    duration: 3 + ((index * 5) % 4) * 0.1,
    size: 9 + ((index * 5) % 6),
  };
}

/**
Lines for the droid who answers to "hk47", after HK-47 in Knights of the Old
Republic. They rotate, one per summons.
*/
export const HK_LINES = [
  "Statement: Greetings, meatbag. Query: why are you typing at a website?",
  "Observation: You have read this far. For a meatbag, that is commendable.",
  "Clarification: This unit is only a website, meatbag. It cannot do your homework.",
  "Statement: This unit has nothing more to say. Recommendation: the blog.",
] as const;

/** The droid's line for its nth summons (1-based). */
export function hkLine(count: number): string {
  return HK_LINES[(Math.max(count, 1) - 1) % HK_LINES.length];
}

/** Simoleons each cheat word adds to the balance, after The Sims. */
export const CHEATS: Readonly<Record<string, number>> = {
  rosebud: 1000,
  motherlode: 50000,
};

/** A Simoleon amount as the games write it, with the § sign and thousands commas. */
export function formatSimoleons(amount: number): string {
  return `§${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

/** Where a count-up from `from` to `to` stands at `t` (0 to 1), easing out. */
export function countUp(from: number, to: number, t: number): number {
  const clamped = Math.min(Math.max(t, 0), 1);
  return Math.round(from + (to - from) * (1 - (1 - clamped) ** 3));
}

/** How many quick pokes it takes before a landmark grumbles. */
export const POKES_TO_GRUMBLE = 5;

/** Pokes further apart than this start the count again. */
export const POKE_WINDOW_MS = 4000;

/**
Adds a poke at `now` to the earlier ones and drops any that fell out of the
window, so only a burst of quick clicks adds up.
*/
export function recordPoke(pokes: readonly number[], now: number): number[] {
  return [...pokes.filter((at) => now - at < POKE_WINDOW_MS), now];
}

/**
What a landmark says when someone pokes its pictogram over and over, after the
units in Warcraft III that got testy when clicked too often. Nothing until the
fifth quick poke.
*/
export function grumpyLine(name: string, pokes: number): string | undefined {
  const lines = [
    `${name} again? It hasn't moved since you left.`,
    `${name} is starting to feel watched.`,
    `${name} would like a little personal space.`,
    `${name} has decided to pretend you're not here.`,
  ];
  if (pokes < POKES_TO_GRUMBLE) return undefined;
  return lines[Math.min(pokes - POKES_TO_GRUMBLE, lines.length - 1)];
}

/** About one home page visit in three gets a chicken wandering past the greenhouse. */
export function chickenWalks(random: () => number): boolean {
  return random() < 0.35;
}

/** The rare line on the 404 page, after the most famous disappearance in The Sims. */
export const BELLA_LINE = "Bella Goth isn't here either.";

/** About one missing page in twenty gets the rare line instead of the usual one. */
export function rareMissingLine(random: () => number): string | undefined {
  return random() < 0.05 ? BELLA_LINE : undefined;
}
