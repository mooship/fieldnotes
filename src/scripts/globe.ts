import {
  AFRICA,
  EUROPE,
  type GlobeView,
  globeView,
  graticulePaths,
  outlinePath,
  placeNames,
} from "../lib/globe";
import css from "../styles/globe.css?inline";
import { adoptStyles } from "./adopt-styles";

adoptStyles(css);

const SVG = "http://www.w3.org/2000/svg";
const SHOWN_MS = 6000;

function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | number> = {}
): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, String(value));
  }
  return element;
}

/**
Shows the old globe in the middle of the screen for a few seconds, turning
slowly unless motion is reduced. Escape or a click puts it away sooner. It is
a drawing only, hidden from assistive technology; the toast says what it is.
*/
export function showGlobe(still: boolean): boolean {
  if (document.querySelector(".old-globe, .star-map[open]")) return false;
  const plate = document.createElement("div");
  plate.className = "old-globe no-print";
  plate.setAttribute("aria-hidden", "true");

  const drawing = svg("svg", { viewBox: "-170 -170 340 340" });
  const sea = svg("circle", { class: "globe-sea", r: globeView(0).radius });
  const grid = svg("path", { class: "globe-grid" });
  const land = svg("path", { class: "globe-land" });
  const names = svg("g", { class: "globe-names" });
  const rim = svg("circle", { class: "globe-rim", r: globeView(0).radius });
  drawing.append(sea, grid, land, names, rim);

  const caption = document.createElement("p");
  caption.textContent = "Grandpa's globe, 1989";
  plate.append(drawing, caption);

  function draw(view: GlobeView): void {
    grid.setAttribute("d", graticulePaths(view).join(""));
    land.setAttribute(
      "d",
      outlinePath(AFRICA, view) + outlinePath(EUROPE, view)
    );
    names.replaceChildren(
      ...placeNames(view).map((name) => {
        const group = svg("g");
        const [dx, dy] = name.dot;
        group.append(
          svg("line", {
            x1: dx,
            y1: dy,
            x2: name.text[0],
            y2: name.text[1] - 4,
          }),
          svg("circle", { cx: dx, cy: dy, r: 2.5 })
        );
        name.lines.forEach((line, index) => {
          const text = svg("text", {
            x: name.text[0],
            y: name.text[1] + index * 13,
            "text-anchor": name.anchor,
          });
          text.textContent = line;
          group.append(text);
        });
        return group;
      })
    );
  }

  const started = performance.now();
  let frame = 0;
  function turn(now: number): void {
    draw(globeView((now - started) / SHOWN_MS));
    frame = requestAnimationFrame(turn);
  }
  draw(globeView(still ? 0.5 : 0));
  if (!still) frame = requestAnimationFrame(turn);
  document.body.append(plate);

  const timer = window.setTimeout(close, SHOWN_MS);
  function onKey(event: KeyboardEvent): void {
    if (event.key === "Escape") close();
  }
  function close(): void {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("click", close);
    plate.remove();
  }
  document.addEventListener("keydown", onKey);
  document.addEventListener("click", close);
  return true;
}
