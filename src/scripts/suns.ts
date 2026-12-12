/** Three suns cross the top of the page in no particular order, after Three-Body. */
export function crossSuns(): void {
  if (document.querySelector(".suns")) return;
  const layer = document.createElement("div");
  layer.className = "suns no-print";
  layer.setAttribute("aria-hidden", "true");
  for (let i = 1; i <= 3; i++) {
    const sun = document.createElement("span");
    sun.className = `sun sun-${i}`;
    layer.append(sun);
  }
  document.body.append(layer);
  window.setTimeout(() => layer.remove(), 7500);
}
