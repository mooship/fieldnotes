import { PAGES_KEY, recordPage } from "../lib/creature";
import { landmarkForPath, recordVisit, VISITS_KEY } from "../lib/island";
import { drawCreature } from "./creature";

/** Marks the landmark this page belongs to as visited, for the island's tick and count. */
function remember(): void {
  const id = landmarkForPath(location.pathname, location.hash);
  if (!id) return;
  try {
    localStorage.setItem(
      VISITS_KEY,
      recordVisit(localStorage.getItem(VISITS_KEY), id)
    );
  } catch {
    // Storage can be off or full; the island just shows no ticks.
  }
}

/** Counts this page towards the footer creature's evolution and draws it. */
function evolve(): void {
  let raw: string | null = null;
  try {
    raw = recordPage(localStorage.getItem(PAGES_KEY), location.pathname);
    localStorage.setItem(PAGES_KEY, raw);
  } catch {
    // Without storage the creature stays a cell.
  }
  drawCreature(raw);
}

remember();
evolve();
addEventListener("hashchange", remember);
