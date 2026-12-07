import { APPS, type AppCategory, filterApps } from "../lib/apps";
import { resolveView } from "../lib/view";
import { DRAG_QUERY } from "../lib/window-drag";
import { initWindowDrag } from "./window-drag";

const lifecycle: { controller: AbortController | undefined } = {
  controller: undefined,
};

type WindowState = "open" | "minimised" | "closed";

function currentView() {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem("timothybrits-view");
  } catch {
    stored = null;
  }
  return resolveView(new URLSearchParams(location.search).get("view"), stored);
}

function initialiseDesktop() {
  lifecycle.controller?.abort();
  const controller = new AbortController();
  lifecycle.controller = controller;
  const { signal } = controller;
  const root = document.documentElement;
  const view = currentView();
  const isPlain = view === "plain";
  try {
    localStorage.setItem("timothybrits-view", view);
  } catch {
    /* Storage errors never block reading. */
  }
  root.dataset.view = view;
  root.dataset.desktopReady = "true";
  for (const link of document.querySelectorAll<HTMLAnchorElement>(
    "[data-view-toggle]"
  )) {
    const shownIn = link.dataset.viewToggle;
    link.hidden = shownIn !== (isPlain ? "plain" : "desktop");
    link.href = `${location.pathname}?view=${isPlain ? "desktop" : "plain"}`;
  }
  for (const launcher of document.querySelectorAll<HTMLElement>(
    ".is-program-launcher"
  )) {
    launcher.hidden = isPlain;
  }

  const status = document.querySelector<HTMLElement>("[data-desktop-status]");
  const announce = (text: string) => {
    if (status) {
      status.textContent = text;
    }
  };

  const windows = [...document.querySelectorAll<HTMLElement>("[data-window]")];
  const states = new Map<HTMLElement, WindowState>();
  const openers = new Map<HTMLElement, HTMLElement>();
  for (const item of windows) {
    states.set(item, item.hidden ? "closed" : "open");
  }
  const windowList = document.querySelector<HTMLElement>("[data-window-list]");
  const menuToggle =
    document.querySelector<HTMLButtonElement>("[data-menu-toggle]");
  const menu = document.querySelector<HTMLElement>("#os-menu");
  const searchInput =
    document.querySelector<HTMLInputElement>("#menu-search-input");
  let active: HTMLElement | undefined;

  const titleOf = (item: HTMLElement) =>
    item.dataset.title ?? item.getAttribute("aria-label") ?? "Window";

  function listButtonFor(item: HTMLElement) {
    return windowList?.querySelector<HTMLButtonElement>(
      `[data-for="${CSS.escape(item.id)}"]`
    );
  }

  function renderWindowList() {
    if (!windowList) {
      return;
    }
    for (const item of windows) {
      const state = states.get(item);
      let button = listButtonFor(item);
      if (state === "closed") {
        button?.remove();
        continue;
      }
      if (!button) {
        button = document.createElement("button");
        button.type = "button";
        button.className = "panel-window";
        button.dataset.for = item.id;
        button.textContent = titleOf(item);
        button.addEventListener("click", () => toggleFromList(item), {
          signal,
        });
        windowList.append(button);
      }
      const isActive = state === "open" && active === item;
      button.setAttribute("aria-pressed", String(isActive));
      button.classList.toggle("is-minimised", state === "minimised");
    }
  }

  let lockedAt: number | undefined;
  function syncScrollLock() {
    const covering = windows.some(
      (item) =>
        !item.hidden &&
        (item.classList.contains("is-program") ||
          item.classList.contains("is-maximised"))
    );
    if (covering && lockedAt === undefined) {
      lockedAt = window.scrollY;
    } else if (!covering && lockedAt !== undefined) {
      const restore = lockedAt;
      lockedAt = undefined;
      root.classList.remove("has-fullscreen-window");
      if (window.scrollY !== restore) {
        window.scrollTo(0, restore);
      }
      return;
    }
    root.classList.toggle("has-fullscreen-window", covering);
  }
  signal.addEventListener("abort", () => {
    root.classList.remove("has-fullscreen-window");
  });

  function focusWindow(target: HTMLElement | undefined) {
    active = target;
    for (const item of windows) {
      item.classList.toggle("is-active", item === target);
    }
    renderWindowList();
  }

  function openWindow(item: HTMLElement, opener?: HTMLElement) {
    if (opener) {
      openers.set(item, opener);
    }
    const before = states.get(item);
    states.set(item, "open");
    item.hidden = false;
    for (const other of windows) {
      if (other !== item && other.classList.contains("is-maximised")) {
        other.classList.remove("is-maximised");
        markMaximised(other, false);
      }
    }
    syncScrollLock();
    focusWindow(item);
    item.focus({ preventScroll: true });
    if (!matchMedia(DRAG_QUERY).matches) {
      item.scrollIntoView({ block: "nearest" });
    }
    if (before !== "open") {
      announce(
        `${titleOf(item)} ${before === "minimised" ? "restored" : "opened"}`
      );
    }
    item.dispatchEvent(new CustomEvent("os:open", { bubbles: true }));
  }

  function minimiseWindow(item: HTMLElement) {
    states.set(item, "minimised");
    item.hidden = true;
    syncScrollLock();
    if (active === item) {
      active = undefined;
    }
    item.classList.remove("is-active");
    renderWindowList();
    listButtonFor(item)?.focus({ preventScroll: true });
    announce(`${titleOf(item)} minimised`);
  }

  let programsLoaded = false;
  const warmPrograms = () => {
    if (!programsLoaded) {
      programsLoaded = true;
      void import("./programs");
    }
  };
  document.addEventListener(
    "os:open",
    (event) => {
      const item = event.target as HTMLElement;
      if (item.classList.contains("is-program") && !item.dataset.module) {
        warmPrograms();
      }
    },
    { signal, capture: true }
  );
  const warmFor = (event: Event) => {
    const id = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-program]"
    )?.dataset.program;
    const target = id
      ? document.querySelector<HTMLElement>(`#${CSS.escape(`window-${id}`)}`)
      : null;
    if (target && !target.dataset.module) {
      warmPrograms();
    }
  };
  document.addEventListener("pointerover", warmFor, { signal, passive: true });
  document.addEventListener("focusin", warmFor, { signal });
  document.addEventListener(
    "os:request-open",
    (event) => {
      const { id } = (event as CustomEvent<{ id: string }>).detail;
      const target = document.querySelector<HTMLElement>(
        `#${CSS.escape(`window-${id}`)}`
      );
      if (target) {
        openWindow(target);
      }
    },
    { signal }
  );

  function closeWindow(item: HTMLElement, returnFocus = true) {
    states.set(item, "closed");
    item.hidden = true;
    item.classList.remove("is-maximised", "is-active");
    syncScrollLock();
    markMaximised(item, false);
    if (active === item) {
      active = undefined;
    }
    renderWindowList();
    item.dispatchEvent(new CustomEvent("os:close", { bubbles: true }));
    announce(`${titleOf(item)} closed`);
    if (returnFocus) {
      const opener = openers.get(item);
      const visible = (element: HTMLElement | undefined) =>
        element?.isConnected && element.getClientRects().length > 0
          ? element
          : undefined;
      const icon = opener?.dataset.app
        ? document.querySelector<HTMLElement>(
            `.desktop-icon[data-app="${CSS.escape(opener.dataset.app)}"]`
          )
        : null;
      const target = opener
        ? (visible(opener) ?? visible(icon ?? undefined) ?? menuToggle)
        : visible(
            document.querySelector<HTMLElement>(".desktop-icon") ?? undefined
          );
      (target ?? menuToggle)?.focus({ preventScroll: true });
    }
  }

  function toggleFromList(item: HTMLElement) {
    if (states.get(item) === "open" && active === item) {
      minimiseWindow(item);
    } else {
      openWindow(item);
    }
  }

  function markMaximised(item: HTMLElement, maximised: boolean) {
    const button = item.querySelector<HTMLElement>("[data-maximise]");
    button?.setAttribute("aria-pressed", String(maximised));
    button?.setAttribute("title", maximised ? "Restore" : "Maximise");
  }

  function toggleMaximise(item: HTMLElement) {
    const maximised = item.classList.toggle("is-maximised");
    syncScrollLock();
    markMaximised(item, maximised);
    announce(`${titleOf(item)} ${maximised ? "maximised" : "restored"}`);
  }

  initWindowDrag(windows, signal);

  for (const item of windows) {
    item.addEventListener("pointerdown", () => focusWindow(item), { signal });
    item.addEventListener("focusin", () => focusWindow(item), { signal });
    item
      .querySelector("[data-close]")
      ?.addEventListener("click", () => closeWindow(item), { signal });
    item
      .querySelector("[data-minimise]")
      ?.addEventListener("click", () => minimiseWindow(item), { signal });
    item
      .querySelector("[data-maximise]")
      ?.addEventListener("click", () => toggleMaximise(item), { signal });
    item.addEventListener(
      "keydown",
      (event) => {
        const key = event as KeyboardEvent;
        const onBar = (key.target as HTMLElement).closest(".window-bar");
        if (key.key !== "Escape" || key.defaultPrevented) {
          return;
        }
        if (onBar || key.target === item) {
          key.preventDefault();
          closeWindow(item);
        }
      },
      { signal }
    );
  }

  document.addEventListener(
    "click",
    (event) => {
      const launcher = (event.target as HTMLElement).closest<HTMLElement>(
        "[data-window-target], [data-program]"
      );
      if (!launcher || event.defaultPrevented) {
        return;
      }
      const id = launcher.dataset.windowTarget || launcher.dataset.program;
      const target = id
        ? document.querySelector<HTMLElement>(`#${CSS.escape(`window-${id}`)}`)
        : null;
      if (!target) {
        return;
      }
      event.preventDefault();
      setMenu(false, false);
      openWindow(target, launcher);
    },
    { signal, capture: true }
  );

  let menuLockedAt: number | undefined;
  signal.addEventListener("abort", () => {
    root.classList.remove("has-open-menu");
  });

  function setMenu(open: boolean, returnFocus = true) {
    if (!menu || !menuToggle) {
      return;
    }
    menu.hidden = !open;
    menuToggle.setAttribute("aria-expanded", String(open));
    root.classList.toggle("has-open-menu", open);
    if (open) {
      menuLockedAt ??= window.scrollY;
    } else if (menuLockedAt !== undefined) {
      const restore = menuLockedAt;
      menuLockedAt = undefined;
      if (window.scrollY !== restore) {
        window.scrollTo(0, restore);
      }
    }
    if (open) {
      if (matchMedia("(pointer: fine)").matches) {
        searchInput?.focus();
      } else {
        menu.querySelector<HTMLElement>(".menu-app:not([hidden])")?.focus();
      }
    } else if (returnFocus) {
      menuToggle.focus();
    }
  }

  let category: AppCategory | "all" = "all";
  function applyFilter() {
    const matches = new Set(
      filterApps(APPS, searchInput?.value ?? "", category).map((app) => app.id)
    );
    for (const entry of document.querySelectorAll<HTMLElement>(
      "[data-app-item]"
    )) {
      entry.hidden = !matches.has(entry.dataset.appItem ?? "");
    }
    const text = document.querySelector<HTMLElement>("[data-menu-status]");
    if (text) {
      text.textContent =
        matches.size === 0 ? "Nothing matches that search." : "";
    }
  }

  menuToggle?.addEventListener("click", () => setMenu(Boolean(menu?.hidden)), {
    signal,
  });
  searchInput?.addEventListener("input", applyFilter, { signal });
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "[data-category]"
  )) {
    button.addEventListener(
      "click",
      () => {
        category = (button.dataset.category ?? "all") as AppCategory | "all";
        for (const other of document.querySelectorAll<HTMLElement>(
          "[data-category]"
        )) {
          other.setAttribute("aria-pressed", String(other === button));
        }
        applyFilter();
      },
      { signal }
    );
  }
  document.querySelector("[data-menu-close-all]")?.addEventListener(
    "click",
    () => {
      for (const item of windows) {
        if (states.get(item) !== "closed") {
          closeWindow(item, false);
        }
      }
      setMenu(false);
    },
    { signal }
  );
  document.querySelector("[data-menu-plain]")?.addEventListener(
    "click",
    () => {
      location.assign(`${location.pathname}?view=plain`);
    },
    { signal }
  );
  menu?.addEventListener(
    "keydown",
    (event) => {
      const key = event as KeyboardEvent;
      if (key.key === "Escape") {
        key.preventDefault();
        setMenu(false);
        return;
      }
      if (key.key !== "ArrowDown" && key.key !== "ArrowUp") {
        return;
      }
      const items = [
        ...menu.querySelectorAll<HTMLElement>(
          "[data-app-item]:not([hidden]) .menu-app"
        ),
      ];
      const index = items.indexOf(document.activeElement as HTMLElement);
      const next =
        key.key === "ArrowDown"
          ? (items[index + 1] ?? items[0])
          : (items[index - 1] ?? items.at(-1));
      if (next) {
        key.preventDefault();
        next.focus();
      }
    },
    { signal }
  );
  document.addEventListener(
    "pointerdown",
    (event) => {
      const target = event.target as Node;
      if (
        menu &&
        !menu.hidden &&
        !menu.contains(target) &&
        !menuToggle?.contains(target)
      ) {
        setMenu(false, false);
      }
    },
    { signal }
  );
  menu?.addEventListener(
    "focusout",
    (event) => {
      const next = (event as FocusEvent).relatedTarget as Node | null;
      if (next && !menu.contains(next) && !menuToggle?.contains(next)) {
        setMenu(false, false);
      }
    },
    { signal }
  );

  const clock = document.querySelector<HTMLTimeElement>("[data-clock]");
  const dateFormatter = new Intl.DateTimeFormat("en-ZA", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const timeFormatter = new Intl.DateTimeFormat("en-ZA", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  function tick() {
    if (clock) {
      const now = new Date();
      clock.dateTime = now.toISOString();
      const date = document.createElement("span");
      date.className = "clock-date";
      date.textContent = `${dateFormatter.format(now)} `;
      clock.replaceChildren(date, timeFormatter.format(now));
    }
  }
  tick();
  const timer = window.setInterval(tick, 30_000);
  signal.addEventListener("abort", () => window.clearInterval(timer));

  const first = windows.find((item) => states.get(item) === "open");
  focusWindow(first);
  applyFilter();
}

document.addEventListener("astro:page-load", initialiseDesktop);
document.addEventListener("astro:after-swap", () => {
  document.documentElement.dataset.view = currentView();
});
document.addEventListener("astro:before-swap", () =>
  lifecycle.controller?.abort()
);
