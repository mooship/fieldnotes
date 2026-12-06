import {
  canSpawnRipple,
  isBareWallpaper,
  MOOD_REFRESH_MS,
  moodForHour,
} from "../lib/ambient";

const lifecycle: { controller: AbortController | undefined } = {
  controller: undefined,
};

function initialiseWallpaper() {
  lifecycle.controller?.abort();
  const controller = new AbortController();
  lifecycle.controller = controller;
  const { signal } = controller;
  const root = document.documentElement;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  const applyMood = () => {
    root.dataset.time = moodForHour(new Date().getHours());
  };
  applyMood();
  const timer = window.setInterval(applyMood, MOOD_REFRESH_MS);
  signal.addEventListener("abort", () => window.clearInterval(timer));

  document.addEventListener(
    "click",
    (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (
        root.dataset.view !== "desktop" ||
        reducedMotion.matches ||
        !isBareWallpaper(target) ||
        !canSpawnRipple(document.querySelectorAll(".wallpaper-ripple").length)
      ) {
        return;
      }
      const ripple = document.createElement("span");
      ripple.className = "wallpaper-ripple no-print";
      ripple.setAttribute("aria-hidden", "true");
      ripple.style.left = `${event.clientX}px`;
      ripple.style.top = `${event.clientY}px`;
      ripple.addEventListener("animationend", () => ripple.remove(), {
        once: true,
      });
      document.body.append(ripple);
      window.setTimeout(() => ripple.remove(), 2000);
    },
    { signal, passive: true }
  );
}

document.addEventListener("astro:page-load", initialiseWallpaper);
document.addEventListener("astro:before-swap", () =>
  lifecycle.controller?.abort()
);
