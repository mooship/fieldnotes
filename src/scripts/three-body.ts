import { bindWebglToggle } from "./webgl";

const figure = document.querySelector<HTMLElement>("[data-three-body]");
const button = figure?.querySelector<HTMLButtonElement>(
  "[data-three-body-toggle]"
);
const stage = figure?.querySelector<HTMLElement>("[data-three-body-stage]");
const sketch = figure?.querySelector<HTMLElement>("figure");

if (button && stage && sketch) {
  bindWebglToggle({
    button,
    idle: "Watch three suns",
    starting: "Starting…",
    running: "Stop the suns",
    async start() {
      const { watchSuns } = await import("./three-body-3d");
      return watchSuns(stage);
    },
    fallback: sketch,
    failure: "This browser can't draw the three suns, so the sketch stays.",
  });
}
