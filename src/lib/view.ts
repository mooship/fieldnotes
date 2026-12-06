export type ViewMode = "plain" | "desktop";

/**
The one rule for the view: the `?view` query wins, then the stored choice, and
only the exact word `plain` gives the plain view. `desktop.ts` uses this; the
blocking head script `appearance-early.js` repeats it in plain JavaScript so the
first paint already has the right layout, and `view.test.ts` keeps the two equal.
*/
export function resolveView(
  requested: string | null,
  stored: string | null
): ViewMode {
  return (requested ?? stored) === "plain" ? "plain" : "desktop";
}
