const SVG = "http://www.w3.org/2000/svg";

/** A small chicken wanders past the greenhouse on the island map, after Stardew Valley. */
export function walkChicken(): void {
  const map = document.querySelector<SVGSVGElement>(".island-map");
  const greenhouse = map?.querySelector<SVGGElement>(
    '[data-landmark="greenhouse"]'
  );
  if (!map || !greenhouse) return;
  const at = greenhouse.transform.baseVal.consolidate()?.matrix;
  if (!at) return;
  const path = document.createElementNS(SVG, "g");
  path.setAttribute("transform", `translate(${at.e - 34} ${at.f + 22})`);
  const chicken = document.createElementNS(SVG, "g");
  chicken.setAttribute("class", "chicken");
  for (const d of [
    "M-5 0a6 5 0 0 0 10 0c0-3-1-6-4-6l1-3h-3l-1 3c-3 0-3 3-3 6Z",
    "M2-8l3 1-3 1",
    "M-2 5v3M2 5v3",
  ]) {
    const shape = document.createElementNS(SVG, "path");
    shape.setAttribute("d", d);
    chicken.append(shape);
  }
  path.append(chicken);
  map.insertBefore(path, map.querySelector(".fog"));
  chicken.addEventListener("animationend", () => path.remove());
}
