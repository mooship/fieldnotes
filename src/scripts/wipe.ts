import type { Line } from "../lib/terminal-output";
import {
  PANIC_LINES,
  RESTORE_LABEL,
  removalDelay,
  WIPE_ANNOUNCE_END,
  WIPE_ANNOUNCE_START,
  type WipeAction,
} from "../lib/terminal-rm";

export interface WipeOptions {
  action: WipeAction;
  log: HTMLElement;
  renderLine: (line: Line) => HTMLElement;
  announce: (text: string) => void;
  signal: AbortSignal;
  onDone: () => void;
}

const CLASSES = ["is-wiping", "is-crumbling", "is-restoring"] as const;

function buildShield() {
  const shield = document.createElement("div");
  shield.className = "wipe-screen";
  shield.setAttribute("aria-hidden", "true");
  const panic = document.createElement("pre");
  panic.className = "wipe-panic";
  panic.textContent = PANIC_LINES.join("\n");
  const restore = document.createElement("div");
  restore.className = "wipe-restore";
  const label = document.createElement("p");
  label.textContent = RESTORE_LABEL;
  const bar = document.createElement("div");
  bar.className = "wipe-bar";
  const fill = document.createElement("span");
  bar.append(fill);
  restore.append(label, bar);
  shield.append(panic, restore);
  return { shield, fill };
}

/**
Plays the pretend deletion. It only adds classes to the root, one covering
screen and a box in the Terminal log, and takes every one of them away again,
so windows, storage and focus are exactly as they were. The shield also catches
clicks, so nothing underneath can be pressed while the show runs.
*/
export function startWipe(options: WipeOptions): void {
  const { action, log, renderLine, announce, signal, onDone } = options;
  const root = document.documentElement;
  const local = new AbortController();
  const timers = new Set<number>();
  const { shield, fill } = buildShield();
  const box = document.createElement("div");
  box.className = "term-wipe";
  box.setAttribute("aria-hidden", "true");
  let printed = 0;
  let stepIndex = -1;
  let finished = false;

  const later = (run: () => void, ms: number) => {
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
  };

  const printRemoved = (until: number) => {
    const end = Math.min(until, action.removed.length);
    while (printed < end) {
      box.append(renderLine(action.removed[printed]));
      printed += 1;
    }
    log.scrollTop = log.scrollHeight;
  };

  const cleanup = () => {
    finished = true;
    local.abort();
    for (const timer of timers) {
      window.clearTimeout(timer);
    }
    timers.clear();
    root.classList.remove(...CLASSES);
    shield.remove();
  };

  const finish = () => {
    if (finished) {
      return;
    }
    printRemoved(action.removed.length);
    cleanup();
    log.append(...action.recovered.map(renderLine));
    log.scrollTop = log.scrollHeight;
    announce(WIPE_ANNOUNCE_END);
    onDone();
  };

  const enter = (step: WipeAction["steps"][number]) => {
    if (step.name === "delete") {
      const delay = removalDelay(action.removed.length, step.durationMs);
      const tick = () => {
        printRemoved(printed + 1);
        if (printed < action.removed.length) {
          later(tick, delay);
        }
      };
      tick();
    } else if (step.name === "crumble") {
      root.classList.add("is-crumbling");
    } else if (step.name === "panic") {
      shield.dataset.stage = "panic";
    } else if (step.name === "restore") {
      shield.dataset.stage = "restore";
      fill.style.animationDuration = `${step.durationMs}ms`;
    } else {
      shield.dataset.stage = "recover";
      root.classList.remove("is-crumbling");
      root.classList.add("is-restoring");
    }
  };

  const advance = () => {
    stepIndex += 1;
    const step = action.steps[stepIndex];
    if (!step) {
      finish();
      return;
    }
    enter(step);
    later(advance, step.durationMs);
  };

  signal.addEventListener(
    "abort",
    () => {
      if (!finished) {
        cleanup();
      }
    },
    { once: true }
  );

  root.classList.add("is-wiping");
  document.body.append(shield);
  log.append(box);
  announce(WIPE_ANNOUNCE_START);
  shield.addEventListener("click", finish, { signal: local.signal });
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Tab" || event.repeat) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      finish();
    },
    { signal: local.signal, capture: true }
  );
  advance();
}
