/** Where the pages a visitor has seen are kept, in this browser only. */
export const PAGES_KEY = "creature-pages";

const LIMIT = 50;

/**
The footer creature's stages, after Spore: it starts as a cell and evolves as
someone reads more of the site. `pages` is how many different pages it takes.
*/
export const CREATURE_STAGES = [
  { pages: 1, name: "Cell" },
  { pages: 3, name: "Creature" },
  { pages: 6, name: "Tribe" },
  { pages: 10, name: "Civilization" },
  { pages: 15, name: "Space" },
] as const;

/** One spelling per page, so /now, /now/ and /now.md count once. */
export function normalisePath(path: string): string {
  const bare = path.toLowerCase().replace(/\.md$/, "").replace(/\/+$/, "");
  return bare || "/";
}

export function parsePages(raw: string | null): Set<string> {
  return new Set((raw ?? "").split(",").filter((p) => p.startsWith("/")));
}

/** Adds a page and returns the value to store, capped so it never grows for long. */
export function recordPage(raw: string | null, path: string): string {
  const pages = parsePages(raw);
  if (pages.size < LIMIT) pages.add(normalisePath(path));
  return [...pages].sort().join(",");
}

/** Index into CREATURE_STAGES for a count of pages. */
export function creatureStage(count: number): number {
  let stage = 0;
  for (const [index, { pages }] of CREATURE_STAGES.entries()) {
    if (count >= pages) stage = index;
  }
  return stage;
}
