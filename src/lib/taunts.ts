/**
Numbered reactions, after the chat taunts in Age of Empires II: type a number
anywhere on the page and the matching line appears. The words are our own.
*/
export const TAUNTS: Readonly<Record<number, string>> = {
  1: "Yes.",
  2: "No.",
  3: "Food, please. The villagers are getting peckish.",
  4: "Wood, please. Someone has to build the next page.",
  5: "Gold, please. Hosting isn't free. Actually, it mostly is.",
  11: "Ha ha ha ha!",
  14: "Start the game already! You've been on this page for ages.",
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
