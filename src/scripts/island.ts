import { exploredLabel, parseVisited, VISITS_KEY } from "../lib/island";

const island = document.querySelector<HTMLElement>("[data-island]");

function readVisits(): Set<string> {
  try {
    return parseVisited(localStorage.getItem(VISITS_KEY));
  } catch {
    return new Set();
  }
}

function webglAvailable(): boolean {
  try {
    return document.createElement("canvas").getContext("webgl2") !== null;
  } catch {
    return false;
  }
}

if (island) {
  const visited = readVisits();
  island.toggleAttribute("data-fogged", true);
  for (const id of visited) {
    island.querySelector(`[data-fog="${id}"]`)?.classList.add("cleared");
    for (const place of island.querySelectorAll(`[data-place="${id}"]`)) {
      place.classList.add("visited");
    }
  }
  const explored = island.querySelector<HTMLElement>("[data-explored]");
  if (explored) {
    explored.textContent = exploredLabel(visited);
    explored.hidden = false;
  }

  // On a phone the map is wider than the screen, so start in the middle of the island.
  // The scroller takes keyboard focus so it can be scrolled with the arrow keys (WCAG 2.1.1).
  const scroller = island.querySelector<HTMLElement>("[data-island-scroll]");
  if (scroller) {
    scroller.tabIndex = 0;
    if (scroller.scrollWidth > scroller.clientWidth) {
      scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2;
    }
  }

  const raise = island.querySelector<HTMLButtonElement>("[data-island-raise]");
  const stage = island.querySelector<HTMLElement>("[data-island-stage]");
  if (raise && stage && webglAvailable()) {
    raise.hidden = false;
    let flatten: (() => void) | undefined;
    raise.addEventListener("click", async () => {
      if (flatten) {
        flatten();
        flatten = undefined;
        raise.textContent = "Raise the island";
        return;
      }
      raise.disabled = true;
      raise.textContent = "Raising…";
      try {
        const { raiseIsland } = await import("./island-3d");
        flatten = raiseIsland(stage, visited);
        raise.textContent = "Flatten it";
      } catch {
        raise.textContent = "Raise the island";
        raise.hidden = true;
      } finally {
        raise.disabled = false;
      }
    });
  }
}
