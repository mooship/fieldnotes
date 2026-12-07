/**
Increments and persists a per-`sessionStorage`-key counter, returning the
new count. Used to vary easter-egg messages (e.g. the 404 page, the
wordmark click) across repeat interactions within a browser session.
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
advances on the next expected key, restarts at 1 when the key is the first of
the target, and drops to 0 otherwise. A bare modifier key changes nothing, so
a capital letter does not break the sequence.
*/
export function advanceSequence(
  progress: number,
  key: string,
  target: readonly string[]
): number {
  if (key === "Shift") return progress;
  const lower = key.toLowerCase();
  if (lower === target[progress]) return progress + 1;
  return lower === target[0] ? 1 : 0;
}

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

/**
Lays out petal `index` of `count`. Deterministic, so the spread is even and
testable: columns are spaced across the width, and the other values cycle
through small co-prime sets so no two neighbours move alike.
*/
export function petal(index: number, count: number): Petal {
  return {
    left: ((index + 0.5) / count) * 100,
    drift: ((index * 7) % 11) - 5,
    delay: (index * 1.3) % 9,
    duration: 11 + ((index * 3) % 7),
    size: 9 + ((index * 5) % 6),
  };
}
