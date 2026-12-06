import {
  parseSoundPreference,
  playSound,
  type SoundName,
  serialiseSoundPreference,
} from "../lib/sound";
import { audioContext } from "./audio";

const STORAGE_KEY = "timothybrits-sound";

const state: {
  controller: AbortController | undefined;
  enabled: boolean;
} = { controller: undefined, enabled: false };

function readPreference(): boolean {
  try {
    return parseSoundPreference(localStorage.getItem(STORAGE_KEY));
  } catch {
    return false;
  }
}

function savePreference(enabled: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, serialiseSoundPreference(enabled));
  } catch {
    // Storage can be blocked: the choice then lasts for this page only.
  }
}

function play(name: SoundName) {
  if (!state.enabled) {
    return;
  }
  const context = audioContext();
  if (context) {
    playSound(context, name);
  }
}

function initialiseSound() {
  state.controller?.abort();
  const controller = new AbortController();
  state.controller = controller;
  const { signal } = controller;

  const toggle = document.querySelector<HTMLButtonElement>(
    "[data-sound-toggle]"
  );
  if (!globalThis.AudioContext || !toggle) {
    return;
  }
  const iconOn = toggle.querySelector<HTMLElement>("[data-sound-on]");
  const iconOff = toggle.querySelector<HTMLElement>("[data-sound-off]");
  state.enabled = readPreference();
  const render = () => {
    toggle.setAttribute("aria-pressed", String(state.enabled));
    toggle.title = state.enabled ? "Sound is on" : "Sound is off";
    if (iconOn && iconOff) {
      iconOn.hidden = !state.enabled;
      iconOff.hidden = state.enabled;
    }
  };
  render();
  toggle.hidden = false;
  const setEnabled = (enabled: boolean) => {
    state.enabled = enabled;
    savePreference(enabled);
    render();
    document.dispatchEvent(
      new CustomEvent("timothybrits:sound-state", { detail: { enabled } })
    );
    if (enabled) {
      play("on");
    }
    const status = document.querySelector<HTMLElement>("[data-desktop-status]");
    if (status) {
      status.textContent = enabled ? "Sound on" : "Sound off";
    }
  };
  toggle.addEventListener("click", () => setEnabled(!state.enabled), {
    signal,
  });
  document.addEventListener(
    "timothybrits:sound",
    (event) => setEnabled((event as CustomEvent).detail.enabled),
    { signal }
  );

  document.addEventListener(
    "click",
    (event) => {
      const target = event.target as Element;
      if (target.closest("[data-sound-toggle]")) {
        return;
      }
      if (target.closest("[data-window-target], [data-program]")) {
        play("open");
      } else if (target.closest("[data-close]")) {
        play("close");
      } else if (
        !target.closest("[data-quiet]") &&
        target.closest("a[href], button")
      ) {
        play("click");
      }
    },
    { signal }
  );
}

document.addEventListener("astro:page-load", initialiseSound);
document.addEventListener("astro:before-swap", () => state.controller?.abort());
