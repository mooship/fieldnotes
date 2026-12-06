import {
  parseSoundPreference,
  playSound,
  type SoundName,
  serialiseSoundPreference,
} from "../lib/sound";
import { audioContext } from "./audio";

const STORAGE_KEY = "fieldnotes-sound";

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

function initialiseTaskbar() {
  state.controller?.abort();
  const controller = new AbortController();
  state.controller = controller;
  const { signal } = controller;

  const clock = document.querySelector<HTMLTimeElement>("[data-clock]");
  const tick = () => {
    if (clock) {
      clock.textContent = `${new Date().toLocaleTimeString("en-ZA", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Johannesburg",
      })} SAST`;
    }
  };
  tick();
  const timer = setInterval(tick, 30_000);
  signal.addEventListener("abort", () => clearInterval(timer));

  const toggle = document.querySelector<HTMLButtonElement>(
    "[data-sound-toggle]"
  );
  if (!globalThis.AudioContext || !toggle) {
    return;
  }
  state.enabled = readPreference();
  const render = () => {
    toggle.textContent = state.enabled ? "Sound: on" : "Sound: off";
  };
  render();
  toggle.hidden = false;
  const setEnabled = (enabled: boolean) => {
    state.enabled = enabled;
    savePreference(enabled);
    render();
    play("on");
  };
  toggle.addEventListener("click", () => setEnabled(!state.enabled), {
    signal,
  });
  document.addEventListener(
    "fieldnotes:sound",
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
      if (target.closest("[data-open]")) {
        play("open");
      } else if (target.closest("[data-close]")) {
        play("close");
      } else if (target.closest("a[href], button")) {
        play("click");
      }
    },
    { signal }
  );
}

document.addEventListener("astro:page-load", initialiseTaskbar);
document.addEventListener("astro:before-swap", () => state.controller?.abort());
