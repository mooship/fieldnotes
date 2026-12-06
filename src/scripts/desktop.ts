const lifecycle: { controller: AbortController | undefined } = {
  controller: undefined,
};

function initialiseDesktop() {
  lifecycle.controller?.abort();
  const controller = new AbortController();
  lifecycle.controller = controller;
  const { signal } = controller;
  const root = document.documentElement;
  const requested = new URLSearchParams(location.search).get("view");
  let isPlain = requested === "plain";
  try {
    isPlain =
      (requested ?? localStorage.getItem("timothybrits-view")) === "plain";
    localStorage.setItem("timothybrits-view", isPlain ? "plain" : "desktop");
  } catch {
    isPlain = requested === "plain";
  }
  root.dataset.view = isPlain ? "plain" : "desktop";
  const viewLink =
    document.querySelector<HTMLAnchorElement>("[data-view-toggle]");
  if (viewLink) {
    viewLink.href = `${location.pathname}?view=${isPlain ? "desktop" : "plain"}`;
    viewLink.textContent = isPlain ? "Back to desktop" : "Skip the OS";
  }

  const windows = [...document.querySelectorAll<HTMLElement>("[data-window]")];
  const launchers = [
    ...document.querySelectorAll<HTMLButtonElement>("[data-open]"),
  ];
  function focusWindow(window: HTMLElement) {
    for (const item of windows) {
      item.classList.toggle("is-active", item === window);
    }
  }

  function updateLaunchers() {
    for (const launcher of launchers) {
      const targetId = `window-${launcher.dataset.open}`;
      const target = document.querySelector<HTMLElement>(
        `#${CSS.escape(targetId)}`
      );
      launcher.setAttribute("aria-controls", targetId);
      launcher.setAttribute(
        "aria-expanded",
        String(Boolean(target && !target.hidden))
      );
    }
  }

  function closeWindow(window: HTMLElement) {
    window.hidden = true;
    document
      .querySelector<HTMLButtonElement>(
        `[aria-controls="${CSS.escape(window.id)}"]`
      )
      ?.focus();
    const status = document.querySelector<HTMLElement>("[data-desktop-status]");
    if (status) {
      status.textContent = `${window.getAttribute("aria-label")} closed`;
    }
    updateLaunchers();
  }

  for (const window of windows) {
    window.addEventListener("pointerdown", () => focusWindow(window), {
      signal,
    });
    window.addEventListener("focusin", () => focusWindow(window), { signal });
    window
      .querySelector("[data-close]")
      ?.addEventListener("click", () => closeWindow(window), { signal });
    window.querySelector(".window-bar")?.addEventListener(
      "keydown",
      (event) => {
        if (
          event.defaultPrevented ||
          (event as KeyboardEvent).key !== "Escape"
        ) {
          return;
        }
        event.preventDefault();
        closeWindow(window);
      },
      { signal }
    );
  }

  for (const launcher of launchers) {
    launcher.addEventListener(
      "click",
      () => {
        const window = document.querySelector<HTMLElement>(
          `#${CSS.escape(`window-${launcher.dataset.open}`)}`
        );
        if (!window) {
          return;
        }
        window.hidden = false;
        focusWindow(window);
        updateLaunchers();
        window.querySelector<HTMLButtonElement>("[data-window-title]")?.focus();
        window.scrollIntoView({ block: "nearest" });
      },
      { signal }
    );
  }

  updateLaunchers();
  if (windows[0]) {
    focusWindow(windows[0]);
  }
}

document.addEventListener("astro:page-load", initialiseDesktop);
document.addEventListener("astro:before-swap", () =>
  lifecycle.controller?.abort()
);
