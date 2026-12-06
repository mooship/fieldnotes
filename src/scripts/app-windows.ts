import {
  describeView,
  describeViewport,
  prefersReducedMotion,
} from "../lib/monitor";
import {
  type Appearance,
  DEFAULT_APPEARANCE,
  parseAccent,
  parseMotion,
  parseTextSize,
  readAppearance,
  resetAppearance,
  saveChoice,
} from "../lib/settings";
import { formatDuration } from "../lib/terminal-time";
import { appearanceStorage, applyAppearance } from "./settings";

const lifecycle: { controller: AbortController | undefined } = {
  controller: undefined,
};

function initialiseSettingsWindow(signal: AbortSignal) {
  const root = document.querySelector<HTMLElement>("[data-settings]");
  const win = root?.closest<HTMLElement>("[data-window]");
  if (!root || !win) {
    return;
  }
  const status = root.querySelector<HTMLElement>("[data-settings-status]");
  const soundGroup = root.querySelector<HTMLElement>("[data-settings-sound]");
  const soundBox = root.querySelector<HTMLInputElement>('input[name="sound"]');
  const panelToggle = document.querySelector<HTMLElement>(
    "[data-sound-toggle]"
  );
  root.dataset.ready = "true";
  signal.addEventListener("abort", () => delete root.dataset.ready);

  const choose = (name: keyof Appearance, value: string) => {
    const input = root.querySelector<HTMLInputElement>(
      `input[name="${name}"][value="${value}"]`
    );
    if (input) {
      input.checked = true;
    }
  };
  const showAppearance = (appearance: Appearance) => {
    choose("accent", appearance.accent);
    choose("textSize", appearance.textSize);
    choose("motion", appearance.motion);
  };
  const picked = (name: keyof Appearance) =>
    root.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)
      ?.value ?? null;
  const showSound = () => {
    const available = Boolean(panelToggle) && panelToggle?.hidden === false;
    if (soundGroup) {
      soundGroup.hidden = !available;
    }
    if (soundBox) {
      soundBox.checked = panelToggle?.getAttribute("aria-pressed") === "true";
    }
  };
  const say = (text: string) => {
    if (status) {
      status.textContent = text;
    }
  };

  showAppearance(readAppearance(appearanceStorage()));
  showSound();
  win.addEventListener(
    "os:open",
    () => {
      showAppearance(readAppearance(appearanceStorage()));
      showSound();
    },
    { signal }
  );
  document.addEventListener("timothybrits:sound-state", showSound, { signal });

  root.addEventListener(
    "change",
    (event) => {
      const input = event.target as HTMLInputElement;
      if (input.name === "sound") {
        document.dispatchEvent(
          new CustomEvent("timothybrits:sound", {
            detail: { enabled: input.checked },
          })
        );
        return;
      }
      const storage = appearanceStorage();
      if (input.name === "accent") {
        saveChoice(storage, "accent", parseAccent(input.value));
      } else if (input.name === "textSize") {
        saveChoice(storage, "textSize", parseTextSize(input.value));
      } else if (input.name === "motion") {
        saveChoice(storage, "motion", parseMotion(input.value));
      } else {
        return;
      }
      const label = input.closest("label")?.textContent?.trim() ?? input.value;
      applyAppearance({
        accent: parseAccent(picked("accent")),
        textSize: parseTextSize(picked("textSize")),
        motion: parseMotion(picked("motion")),
      });
      say(`${label} chosen`);
    },
    { signal }
  );

  root.querySelector("[data-settings-reset]")?.addEventListener(
    "click",
    () => {
      resetAppearance(appearanceStorage());
      applyAppearance(DEFAULT_APPEARANCE);
      showAppearance(DEFAULT_APPEARANCE);
      say("Appearance reset to the defaults");
    },
    { signal }
  );
}

function initialiseMonitorWindow(signal: AbortSignal) {
  const root = document.querySelector<HTMLElement>("[data-monitor]");
  const win = root?.closest<HTMLElement>("[data-window]");
  if (!root || !win) {
    return;
  }
  const write = (name: string, text: string) => {
    const target = root.querySelector<HTMLElement>(`[data-monitor-${name}]`);
    if (target) {
      target.textContent = text;
    }
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const html = document.documentElement;
  let timer: number | undefined;

  const render = () => {
    write("uptime", formatDuration(performance.now()));
    write("viewport", describeViewport(innerWidth, innerHeight));
    write("view", describeView(html.dataset.view));
    write("page-language", html.lang || "not set");
    write("browser-language", navigator.language);
  };
  const stop = () => {
    window.clearInterval(timer);
    timer = undefined;
  };
  const start = () => {
    stop();
    render();
    if (!prefersReducedMotion(reduced.matches, html.dataset.motion)) {
      timer = window.setInterval(() => {
        if (win.hidden) {
          stop();
        } else {
          render();
        }
      }, 1000);
    }
  };

  win.addEventListener("os:open", start, { signal });
  win.addEventListener("os:close", stop, { signal });
  window.addEventListener(
    "resize",
    () => {
      if (!win.hidden) {
        write("viewport", describeViewport(innerWidth, innerHeight));
      }
    },
    { signal }
  );
  signal.addEventListener("abort", stop);
  if (!win.hidden) {
    start();
  }
}

function initialiseAppWindows() {
  lifecycle.controller?.abort();
  const controller = new AbortController();
  lifecycle.controller = controller;
  initialiseSettingsWindow(controller.signal);
  initialiseMonitorWindow(controller.signal);
}

initialiseAppWindows();
document.addEventListener("astro:page-load", initialiseAppWindows);
document.addEventListener("astro:before-swap", () =>
  lifecycle.controller?.abort()
);
