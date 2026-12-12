import { webglAvailable } from "./webgl";

const figure = document.querySelector<HTMLElement>("[data-three-body]");
const toggle = figure?.querySelector<HTMLButtonElement>(
  "[data-three-body-toggle]"
);
const stage = figure?.querySelector<HTMLElement>("[data-three-body-stage]");

const WATCH = "Watch three suns";
const STOP = "Stop the suns";

if (toggle && stage && webglAvailable()) {
  toggle.hidden = false;
  let stop: (() => void) | undefined;
  // A flag instead of `disabled`, which would throw keyboard focus off the button.
  let starting = false;
  toggle.addEventListener("click", async () => {
    if (starting) return;
    if (stop) {
      stop();
      stop = undefined;
      toggle.textContent = WATCH;
      return;
    }
    starting = true;
    toggle.textContent = "Starting…";
    try {
      const { watchSuns } = await import("./three-body-3d");
      stop = watchSuns(stage);
      toggle.textContent = STOP;
    } catch {
      toggle.textContent = WATCH;
      toggle.hidden = true;
    } finally {
      starting = false;
    }
  });
}
