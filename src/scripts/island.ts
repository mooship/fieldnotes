import { grumpyLine, recordPoke } from "../lib/easter-eggs";
import {
  exploredLabel,
  LANDMARKS,
  parseVisited,
  VISITS_KEY,
} from "../lib/island";
import { bindWebglToggle } from "./webgl";

const island = document.querySelector<HTMLElement>("[data-island]");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

function readVisits(): Set<string> {
  try {
    return parseVisited(localStorage.getItem(VISITS_KEY));
  } catch {
    return new Set();
  }
}

/**
The grumpy egg, after the units in Warcraft III that got testy when clicked
too often. A landmark counts quick pokes: a click or tap on its pictogram,
which links nowhere, or Space on its plate or list link, which would otherwise
only scroll the page. Enter and clicks on the links still go where they lead.
*/
function listenForPokes(root: HTMLElement): void {
  const pokes = new Map<string, number[]>();
  const poke = (id: string) => {
    const times = recordPoke(pokes.get(id) ?? [], performance.now());
    pokes.set(id, times);
    if (!still) {
      root
        .querySelector(`[data-landmark="${id}"] .landmark-body`)
        ?.animate(
          [
            { transform: "translateY(0)" },
            { transform: "translateY(-3px)" },
            { transform: "translateY(0)" },
          ],
          { duration: 220, easing: "ease-out" }
        );
    }
    const name = LANDMARKS.find((landmark) => landmark.id === id)?.name;
    const line = name ? grumpyLine(name, times.length) : undefined;
    if (line) void import("./toast").then(({ say }) => say(line));
  };

  root.querySelector(".island-map")?.addEventListener("click", (event) => {
    const mark = (event.target as Element).closest<SVGGElement>(
      "[data-landmark]"
    );
    if (mark?.dataset.landmark) poke(mark.dataset.landmark);
  });
  root.addEventListener("keydown", (event) => {
    if (event.key !== " " || event.repeat || event.ctrlKey || event.metaKey)
      return;
    const target = event.target as HTMLElement;
    if (target.tagName !== "A") return;
    const id = target.closest<HTMLElement>("[data-place]")?.dataset.place;
    if (!id) return;
    event.preventDefault();
    poke(id);
  });
}

if (island) {
  const visited = readVisits();
  for (const id of visited) {
    for (const place of island.querySelectorAll(`[data-place="${id}"]`)) {
      place.classList.add("visited");
    }
  }
  const explored = island.querySelector<HTMLElement>("[data-explored]");
  if (explored) {
    explored.textContent = exploredLabel(visited);
    explored.hidden = false;
  }
  listenForPokes(island);

  const button = island.querySelector<HTMLButtonElement>("[data-island-raise]");
  const stage = island.querySelector<HTMLElement>("[data-island-stage]");
  const heading = island.querySelector<HTMLElement>("#h-island");
  if (button && stage && heading) {
    bindWebglToggle({
      button,
      idle: "Raise the island",
      starting: "Raising…",
      running: "Flatten it",
      async start() {
        const { raiseIsland } = await import("./island-3d");
        return raiseIsland(stage);
      },
      fallback: heading,
      failure:
        "This browser can't draw the island in 3D, so the flat map stays.",
    });
  }
}
