import { landmarkForPath, recordVisit, VISITS_KEY } from "../lib/island";

/** Clears the fog over a landmark once someone has been there. */
function remember(): void {
  const id = landmarkForPath(location.pathname, location.hash);
  if (!id) return;
  try {
    localStorage.setItem(
      VISITS_KEY,
      recordVisit(localStorage.getItem(VISITS_KEY), id)
    );
  } catch {
    // Storage can be off or full; the map just keeps its fog.
  }
}

remember();
addEventListener("hashchange", remember);
