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
