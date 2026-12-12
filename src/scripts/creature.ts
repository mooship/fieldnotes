import { CREATURE_STAGES, creatureStage, parsePages } from "../lib/creature";

const SVG = "http://www.w3.org/2000/svg";

/** One small drawing per stage, on a 24 by 24 grid. */
const DRAWINGS: readonly (readonly string[])[] = [
  ["M12 6a6 6 0 1 1 0 12a6 6 0 1 1 0-12Z", "M11 11h.01M14 12h.01"],
  [
    "M5 14c0-5 3-8 7-8s7 3 7 8c0 2-2 4-7 4s-7-2-7-4Z",
    "M9 11h.01M15 11h.01",
    "M7 18l-1 3M17 18l1 3",
  ],
  [
    "M8 10a4 4 0 1 1 8 0v5H8Z",
    "M10 10h.01M14 10h.01",
    "M9 15l-1 6M15 15l1 6M8 12l-4 2M16 12l4-3",
    "M20 9V3",
  ],
  ["M3 21V12l4-3 4 3v9", "M11 21V8l5-4 5 4v13", "M6 21v-4M16 21v-5M3 21h18"],
  [
    "M3 14c0-3 4-5 9-5s9 2 9 5-4 4-9 4-9-1-9-4Z",
    "M8 10a4 4 0 0 1 8 0",
    "M7 18l-2 3M17 18l2 3",
  ],
];

/** Draws the footer creature at the stage the visitor's reading has reached. */
export function drawCreature(raw: string | null): void {
  const slot = document.querySelector<HTMLElement>("[data-creature]");
  if (!slot) return;
  const stage = creatureStage(parsePages(raw).size);
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "24");
  svg.setAttribute("height", "24");
  for (const d of DRAWINGS[stage]) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  slot.replaceChildren(svg);
  slot.title = `${CREATURE_STAGES[stage].name} stage. Read more pages to help it evolve.`;
  slot.dataset.stage = String(stage);
}
