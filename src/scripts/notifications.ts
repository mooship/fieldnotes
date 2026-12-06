import {
  badgeText,
  markSeen,
  parsePosts,
  parseSeen,
  SEEN_KEY,
  serialiseSeen,
  slugFromPath,
  unseenPosts,
} from "../lib/notifications";

const lifecycle: { controller: AbortController | undefined } = {
  controller: undefined,
};

function readSeen() {
  try {
    return parseSeen(localStorage.getItem(SEEN_KEY));
  } catch {
    return null;
  }
}

function writeSeen(seen: string[]) {
  try {
    localStorage.setItem(SEEN_KEY, serialiseSeen(seen));
  } catch {
    return;
  }
}

function initialiseNotifications() {
  lifecycle.controller?.abort();
  const controller = new AbortController();
  lifecycle.controller = controller;
  const { signal } = controller;
  const toggle = document.querySelector<HTMLButtonElement>(
    "[data-notif-toggle]"
  );
  const popover = document.querySelector<HTMLElement>("#notif-popover");
  const count = document.querySelector<HTMLElement>("[data-notif-count]");
  const spoken = document.querySelector<HTMLElement>("[data-notif-sr]");
  const list = document.querySelector<HTMLElement>("[data-notif-list]");
  const empty = document.querySelector<HTMLElement>("[data-notif-empty]");
  const mark = document.querySelector<HTMLButtonElement>("[data-notif-mark]");
  const status = document.querySelector<HTMLElement>("[data-desktop-status]");
  if (!toggle || !popover || !count || !spoken || !list || !empty || !mark) {
    return;
  }
  const posts = parsePosts(toggle.dataset.posts);
  let seen = readSeen();

  const record = (slugs: string[]) => {
    seen = markSeen(seen, slugs, posts);
    writeSeen(seen);
  };

  const render = () => {
    const unseen = unseenPosts(posts, seen);
    const text = badgeText(unseen.length);
    count.hidden = unseen.length === 0;
    count.textContent = String(unseen.length);
    spoken.textContent = text ? ` ${text}` : "";
    empty.hidden = unseen.length > 0;
    mark.hidden = unseen.length === 0;
    list.hidden = unseen.length === 0;
    list.replaceChildren(
      ...unseen.map((post) => {
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = `/blog/${post.slug}`;
        link.textContent = `Writing: ${post.title}`;
        link.addEventListener("click", () => record([post.slug]), { signal });
        const date = document.createElement("span");
        date.className = "notif-date";
        date.textContent = post.date;
        item.append(link, date);
        return item;
      })
    );
  };

  const setOpen = (open: boolean, returnFocus = true) => {
    popover.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (open) {
      (
        popover.querySelector<HTMLElement>("a, button:not([hidden])") ?? popover
      ).focus();
    } else if (returnFocus) {
      toggle.focus();
    }
  };

  const current = slugFromPath(location.pathname);
  if (current && posts.some((post) => post.slug === current)) {
    record([current]);
  }
  render();
  toggle.hidden = false;
  toggle.addEventListener("click", () => setOpen(Boolean(popover.hidden)), {
    signal,
  });
  mark.addEventListener(
    "click",
    () => {
      record(posts.map((post) => post.slug));
      render();
      if (status) {
        status.textContent = "All updates marked as read";
      }
      popover.focus();
    },
    { signal }
  );
  for (const target of [popover, toggle]) {
    target.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape" && !popover.hidden) {
          event.preventDefault();
          setOpen(false);
        }
      },
      { signal }
    );
  }
  document.addEventListener(
    "pointerdown",
    (event) => {
      const target = event.target as Node;
      if (
        !popover.hidden &&
        !popover.contains(target) &&
        !toggle.contains(target)
      ) {
        setOpen(false, false);
      }
    },
    { signal }
  );
  popover.addEventListener(
    "focusout",
    (event) => {
      const next = event.relatedTarget as Node | null;
      if (next && !popover.contains(next) && !toggle.contains(next)) {
        setOpen(false, false);
      }
    },
    { signal }
  );
}

document.addEventListener("astro:page-load", initialiseNotifications);
document.addEventListener("astro:before-swap", () =>
  lifecycle.controller?.abort()
);
