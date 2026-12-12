import { PAGES_KEY, recordPage } from "../lib/creature";
import { grumpyLine, incrementSessionCount } from "../lib/easter-eggs";
import {
  LANDMARKS,
  landmarkForPath,
  recordVisit,
  VISITS_KEY,
} from "../lib/island";
import { drawCreature } from "./creature";

/**
Clears the fog over a landmark once someone has been there, and lets the
landmark grumble when the same visitor keeps coming back.
*/
function remember(announce: boolean): void {
  const id = landmarkForPath(location.pathname, location.hash);
  if (!id) return;
  try {
    localStorage.setItem(
      VISITS_KEY,
      recordVisit(localStorage.getItem(VISITS_KEY), id)
    );
    const name = LANDMARKS.find((landmark) => landmark.id === id)?.name ?? "";
    const line = grumpyLine(
      name,
      incrementSessionCount(`landmark-visits:${id}`)
    );
    if (line)
      void import("./toast").then(({ say }) => say(line, undefined, announce));
  } catch {
    // Storage can be off or full; the map just keeps its fog.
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

remember(false);
evolve();
addEventListener("hashchange", () => remember(true));
