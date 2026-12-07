import {
  clampOffset,
  DRAG_QUERY,
  type Offset,
  type Rect,
  stepFromKey,
} from "../lib/window-drag";

const KEY_STEP = 16;
const KEY_STEP_LARGE = 64;

function desktopBounds(): Rect {
  const panelTop =
    document.querySelector(".os-panel")?.getBoundingClientRect().top ??
    innerHeight;
  return { left: 0, top: 0, width: innerWidth, height: panelTop };
}

function typesText(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/**
 * Lets each window be moved by its title bar (pointer) or with Alt and the
 * arrow keys (Shift for bigger steps), only where the fixed desktop applies.
 * Positions live in memory, so a reload puts everything back.
 */
export function initWindowDrag(windows: HTMLElement[], signal: AbortSignal) {
  const query = matchMedia(DRAG_QUERY);
  const offsets = new Map<HTMLElement, Offset>();

  const onDesktop = () =>
    document.documentElement.dataset.view === "desktop" && query.matches;
  const movable = (item: HTMLElement) =>
    onDesktop() && !item.classList.contains("is-maximised");

  const baseRect = (item: HTMLElement, offset: Offset): Rect => {
    const rect = item.getBoundingClientRect();
    return {
      left: rect.left - offset.x,
      top: rect.top - offset.y,
      width: rect.width,
      height: rect.height,
    };
  };

  const place = (item: HTMLElement, wanted: Offset) => {
    const current = offsets.get(item) ?? { x: 0, y: 0 };
    const next = clampOffset(wanted, baseRect(item, current), desktopBounds());
    offsets.set(item, next);
    item.style.setProperty("--drag-x", `${next.x}px`);
    item.style.setProperty("--drag-y", `${next.y}px`);
  };

  for (const item of windows) {
    const bar = item.querySelector<HTMLElement>(".window-bar");
    if (!bar) {
      continue;
    }
    bar.title = "Drag to move. Alt and the arrow keys also move this window.";
    let grab: { id: number; x: number; y: number; from: Offset } | undefined;

    bar.addEventListener(
      "pointerdown",
      (event) => {
        if (
          event.button !== 0 ||
          !movable(item) ||
          (event.target as HTMLElement).closest("button")
        ) {
          return;
        }
        grab = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          from: offsets.get(item) ?? { x: 0, y: 0 },
        };
        bar.setPointerCapture(event.pointerId);
        item.classList.add("is-dragging");
      },
      { signal }
    );
    bar.addEventListener(
      "pointermove",
      (event) => {
        if (grab?.id === event.pointerId) {
          place(item, {
            x: grab.from.x + event.clientX - grab.x,
            y: grab.from.y + event.clientY - grab.y,
          });
        }
      },
      { signal }
    );
    const drop = (event: PointerEvent) => {
      if (grab?.id === event.pointerId) {
        grab = undefined;
        item.classList.remove("is-dragging");
      }
    };
    bar.addEventListener("pointerup", drop, { signal });
    bar.addEventListener("pointercancel", drop, { signal });
    bar.addEventListener("lostpointercapture", drop, { signal });
    item.addEventListener(
      "os:open",
      () => {
        const at = offsets.get(item);
        if (at && movable(item)) {
          place(item, at);
        }
      },
      { signal }
    );
    bar.addEventListener(
      "dblclick",
      (event) => {
        if (onDesktop() && !(event.target as HTMLElement).closest("button")) {
          item.querySelector<HTMLElement>("[data-maximise]")?.click();
        }
      },
      { signal }
    );

    item.addEventListener(
      "keydown",
      (event) => {
        if (
          !event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.defaultPrevented ||
          !movable(item) ||
          typesText(event.target)
        ) {
          return;
        }
        const step = stepFromKey(
          event.key,
          event.shiftKey ? KEY_STEP_LARGE : KEY_STEP
        );
        if (step) {
          event.preventDefault();
          const at = offsets.get(item) ?? { x: 0, y: 0 };
          place(item, { x: at.x + step.x, y: at.y + step.y });
        }
      },
      { signal }
    );
  }

  addEventListener(
    "resize",
    () => {
      for (const [item, offset] of offsets) {
        if (!item.hidden && movable(item)) {
          place(item, offset);
        }
      }
    },
    { signal }
  );
}
