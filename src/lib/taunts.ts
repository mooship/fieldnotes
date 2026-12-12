/**
Numbered reactions, after the numbered chat taunts in Age of Empires II: type
a number anywhere on the page and the matching line appears. The numbers are
the game's; the lines are written for this site.
*/
export const TAUNTS: Readonly<Record<number, string>> = {
  3: "Could someone send food? The villagers are getting peckish.",
  4: "We're short on wood. Someone has to build the next page.",
  5: "Running low on gold. Hosting isn't free. Actually, it mostly is.",
  11: "Ha, ha, ha. Heh.",
  14: "Are we starting or not? You've been on this page for ages.",
  30: "Wololo. You feel a sudden urge to read the blog.",
};

/** Adds a key to the typed number: digits pile up (two at most), anything else clears it. */
export function stepDigits(buffer: string, key: string): string {
  if (!/^\d$/.test(key)) return "";
  return `${buffer}${key}`.slice(-2);
}

/** The reaction for a typed number, if there is one. */
export function tauntFor(buffer: string): string | undefined {
  if (!buffer) return undefined;
  return TAUNTS[Number(buffer)];
}
