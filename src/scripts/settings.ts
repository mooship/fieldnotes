import {
  ACCENTS,
  type Appearance,
  accentTokens,
  fontScale,
  readAppearance,
  type StorageLike,
} from "../lib/settings";

const lifecycle: { controller: AbortController | undefined; loaded: boolean } =
  { controller: undefined, loaded: false };

export function appearanceStorage(): StorageLike | undefined {
  try {
    return localStorage;
  } catch {
    return undefined;
  }
}

/** Sets the accent tokens, the root font size and the motion flag on `<html>`. */
export function applyAppearance(
  appearance: Appearance = readAppearance(appearanceStorage())
) {
  const root = document.documentElement;
  const tokens = accentTokens(appearance.accent);
  for (const name of Object.keys(ACCENTS[0].tokens)) {
    if (appearance.accent === ACCENTS[0].id) {
      root.style.removeProperty(name);
    } else {
      root.style.setProperty(name, tokens[name]);
    }
  }
  root.style.fontSize =
    appearance.textSize === "default" ? "" : fontScale(appearance.textSize);
  root.dataset.accent = appearance.accent;
  root.dataset.motion = appearance.motion;
}

function initialiseSettings() {
  lifecycle.controller?.abort();
  const controller = new AbortController();
  lifecycle.controller = controller;
  applyAppearance();
  document.addEventListener(
    "os:open",
    (event) => {
      const item = event.target as HTMLElement;
      if (!lifecycle.loaded && item.dataset.module === "apps") {
        lifecycle.loaded = true;
        void import("./app-windows");
      }
    },
    { signal: controller.signal, capture: true }
  );
}

document.addEventListener("astro:page-load", initialiseSettings);
document.addEventListener("astro:after-swap", () => applyAppearance());
document.addEventListener("astro:before-swap", () =>
  lifecycle.controller?.abort()
);
