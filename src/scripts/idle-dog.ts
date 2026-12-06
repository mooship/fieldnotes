import { canShowSleepingDog, idleRemaining } from "../lib/ambient";

const lifecycle: { controller: AbortController | undefined } = {
  controller: undefined,
};

const DOG = `<svg viewBox="0 0 28 18" width="28" height="18" focusable="false"><ellipse class="dog-fur" cx="15" cy="12.5" rx="11" ry="5.5"/><circle class="dog-fur" cx="7" cy="11" r="4.4"/><path class="dog-ear" d="M3.4 8.6c-1.8 1.4-1.8 4.6.2 5.8 1.6-1 2.2-3.6-.2-5.8z"/><path class="dog-line" d="M6.2 11h2"/><circle class="dog-nose" cx="4.2" cy="12.4" r="1"/><path class="dog-tail" d="M24.5 10.5c2.6-.4 3.5 2.2 1.6 3.6"/><path class="dog-z" d="M12 2.5h3.2l-3.2 3.4h3.2"/></svg>`;

function initialiseIdleDog() {
  lifecycle.controller?.abort();
  const controller = new AbortController();
  lifecycle.controller = controller;
  const { signal } = controller;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let last = performance.now();
  let dog: HTMLElement | undefined;
  let timer: number | undefined;

  const hide = () => {
    if (!dog) {
      return;
    }
    const leaving = dog;
    dog = undefined;
    leaving.classList.remove("is-visible");
    leaving.addEventListener("transitionend", () => leaving.remove(), {
      once: true,
    });
    window.setTimeout(() => leaving.remove(), 1000);
  };

  const show = () => {
    const clock = document.querySelector<HTMLElement>("[data-clock]");
    const rect = clock?.getBoundingClientRect();
    if (
      !rect ||
      !canShowSleepingDog({
        view: document.documentElement.dataset.view,
        reducedMotion: reducedMotion.matches,
        clockWidth: rect.width,
      })
    ) {
      return;
    }
    const element = document.createElement("span");
    element.className = "sleeping-dog no-print";
    element.setAttribute("aria-hidden", "true");
    element.innerHTML = DOG;
    element.style.left = `${Math.round(rect.left + rect.width / 2 - 14)}px`;
    document.body.append(element);
    dog = element;
    requestAnimationFrame(() => element.classList.add("is-visible"));
  };

  const arm = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(
      () => {
        timer = undefined;
        if (idleRemaining(last, performance.now()) > 0) {
          arm();
        } else {
          show();
        }
      },
      Math.max(1000, idleRemaining(last, performance.now()))
    );
  };

  const wake = () => {
    last = performance.now();
    hide();
    if (timer === undefined) {
      arm();
    }
  };

  for (const type of ["pointermove", "pointerdown", "keydown", "scroll"]) {
    document.addEventListener(type, wake, {
      signal,
      passive: true,
      capture: true,
    });
  }
  signal.addEventListener("abort", () => {
    window.clearTimeout(timer);
    dog?.remove();
  });
  arm();
}

document.addEventListener("astro:page-load", initialiseIdleDog);
document.addEventListener("astro:before-swap", () =>
  lifecycle.controller?.abort()
);
