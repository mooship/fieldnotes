import { navigate } from "astro:transitions/client";
import { type FileEntry, type SortKey, sortFiles } from "../lib/explorer";
import { TRACKS, trackDuration, trackTones } from "../lib/music";
import { type GainLike, scheduleTones } from "../lib/sound";
import {
  type AnimateAction,
  createSession,
  prepareLine,
  runLine,
  type TerminalContext,
  type TerminalEnv,
} from "../lib/terminal";
import { bannerLines } from "../lib/terminal-art";
import {
  complete as completeInput,
  optionsLine,
} from "../lib/terminal-complete";
import { buildFs } from "../lib/terminal-fs";
import { createTextLoader } from "../lib/terminal-index";
import {
  blank,
  echoLine,
  hangColumns,
  type Line,
  plain,
  promptText,
  seg,
} from "../lib/terminal-output";
import type { WipeAction } from "../lib/terminal-rm";
import { formatDuration } from "../lib/terminal-time";
import { audioContext } from "./audio";

const lifecycle: { controller: AbortController | undefined } = {
  controller: undefined,
};

const terminalSession = createSession();
const loadPostTexts = createTextLoader((url) => fetch(url));

function initialiseTerminal(signal: AbortSignal) {
  const root = document.querySelector<HTMLElement>("[data-terminal]");
  const screen = root?.querySelector<HTMLElement>("[data-term-screen]");
  const log = root?.querySelector<HTMLElement>("[data-term-log]");
  const form = root?.querySelector<HTMLFormElement>("[data-term-form]");
  const input = root?.querySelector<HTMLInputElement>("[data-term-input]");
  const promptLabel = root?.querySelector<HTMLElement>("[data-term-prompt]");
  if (!root || !screen || !log || !form || !input || !promptLabel) {
    return;
  }
  const context = JSON.parse(root.dataset.context ?? "{}") as TerminalContext;
  const session = terminalSession;
  const fs = buildFs(context, session.notes);
  const terminalWindow = root.closest<HTMLElement>("[data-window]");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(pointer: fine)");
  let cursor = session.history.length;
  let welcomed = false;
  let wiping = false;
  let running = false;
  let rain: { timer: number; box: HTMLElement; done: Line[] } | undefined;

  const renderLine = (line: Line) => {
    const row = document.createElement("p");
    const hang = hangColumns(line);
    if (hang > 0) {
      row.className = "is-hanging";
      row.style.setProperty("--hang", `${hang}ch`);
    }
    for (const part of line) {
      const span = document.createElement("span");
      span.textContent = part.text;
      if (part.style) {
        span.className = `t-${part.style}`;
      }
      if (part.hidden) {
        span.setAttribute("aria-hidden", "true");
      }
      row.append(span);
    }
    return row;
  };

  const print = (lines: Line[]) => {
    log.append(...lines.map(renderLine));
    log.scrollTop = log.scrollHeight;
  };

  const showPrompt = () => {
    promptLabel.textContent = promptText(session.cwd);
  };

  const measureColumns = () => {
    const probe = document.createElement("span");
    probe.className = "term-probe";
    probe.setAttribute("aria-hidden", "true");
    probe.textContent = "0".repeat(20);
    screen.append(probe);
    const glyph = probe.getBoundingClientRect().width / 20;
    probe.remove();
    const style = getComputedStyle(log);
    const inner =
      log.clientWidth -
      Number.parseFloat(style.paddingLeft) -
      Number.parseFloat(style.paddingRight);
    return glyph > 0 && inner > 0 ? Math.floor(inner / glyph) : 40;
  };

  const environment = (): TerminalEnv => ({
    now: Date.now(),
    startedAt: performance.timeOrigin,
    reducedMotion: reducedMotion.matches,
    seed: Math.floor(Math.random() * 2 ** 31),
    columns: measureColumns(),
  });

  const stopRain = (quiet = false) => {
    if (!rain) {
      return;
    }
    const { timer, box, done } = rain;
    rain = undefined;
    clearInterval(timer);
    box.remove();
    if (!quiet) {
      print(done);
    }
  };

  const startRain = (action: AnimateAction) => {
    const box = document.createElement("div");
    box.className = "term-anim";
    box.setAttribute("aria-hidden", "true");
    log.append(box);
    let index = 0;
    const draw = () => {
      box.replaceChildren(...action.frames[index].map(renderLine));
      log.scrollTop = log.scrollHeight;
    };
    draw();
    const timer = window.setInterval(() => {
      index += 1;
      if (terminalWindow?.hidden) {
        stopRain(true);
      } else if (index >= action.frames.length) {
        stopRain();
      } else {
        draw();
      }
    }, action.intervalMs);
    rain = { timer, box, done: action.done };
  };

  const welcome = () => {
    if (welcomed) {
      return;
    }
    welcomed = true;
    const env = environment();
    print(
      bannerLines({
        uptime: formatDuration(env.now - env.startedAt),
        programs: context.windows.length,
        posts: context.posts.length,
        columns: env.columns,
      })
    );
    print([plain("Type help, or use the buttons below."), blank()]);
  };

  const beginWipe = async (action: WipeAction) => {
    wiping = true;
    const { startWipe } = await import("./wipe");
    if (signal.aborted) {
      wiping = false;
      return;
    }
    startWipe({
      action,
      log,
      renderLine,
      announce: (text) => {
        const status = document.querySelector("[data-desktop-status]");
        if (status) {
          status.textContent = text;
        }
      },
      signal,
      onDone: () => {
        wiping = false;
        const focused = document.activeElement;
        if (focused === document.body || focused === input) {
          input.focus({ preventScroll: true });
        }
      },
    });
  };

  const execute = async (value: string) => {
    if (wiping || running) {
      return;
    }
    stopRain();
    const prepared = prepareLine(value, session);
    cursor = session.history.length;
    print([echoLine(session.cwd, value)]);
    if (prepared.error) {
      session.status = 1;
      print([[seg(`psh: ${prepared.error}`, "error")]]);
      return;
    }
    if (prepared.expanded) {
      print([[seg(prepared.line, "dim")]]);
    }
    running = true;
    let result: Awaited<ReturnType<typeof runLine>>;
    try {
      result = await runLine(
        prepared.line,
        context,
        session,
        environment(),
        loadPostTexts
      );
    } finally {
      running = false;
    }
    showPrompt();
    print(result.lines);
    const { action } = result;
    if (!action) {
      return;
    }
    if (action.type === "clear") {
      log.replaceChildren();
    } else if (action.type === "exit") {
      terminalWindow?.querySelector<HTMLElement>("[data-close]")?.click();
    } else if (action.type === "open-window") {
      document.dispatchEvent(
        new CustomEvent("os:request-open", { detail: { id: action.id } })
      );
    } else if (action.type === "navigate") {
      navigate(action.path);
    } else if (action.type === "open-url") {
      location.assign(action.path);
    } else if (action.type === "open-external") {
      window.open(action.url, "_blank", "noopener,noreferrer");
    } else if (action.type === "sound") {
      document.dispatchEvent(
        new CustomEvent("timothybrits:sound", {
          detail: { enabled: action.enabled },
        })
      );
    } else if (action.type === "wipe") {
      void beginWipe(action);
    } else {
      startRain(action);
    }
  };

  const complete = () => {
    const value = input.value;
    if (!value.trim() || input.selectionStart !== value.length) {
      return false;
    }
    const result = completeInput(value, session.cwd, fs, session);
    if (result.value !== value) {
      input.value = result.value;
      return true;
    }
    if (result.options.length > 1) {
      print([echoLine(session.cwd, value), optionsLine(result.options)]);
      return true;
    }
    return false;
  };

  showPrompt();

  form.addEventListener(
    "submit",
    (event) => {
      event.preventDefault();
      const value = input.value;
      input.value = "";
      void execute(value);
    },
    { signal }
  );

  input.addEventListener(
    "keydown",
    (event) => {
      if (rain) {
        stopRain();
        if (event.key !== "Escape" && event.key !== "Tab") {
          event.preventDefault();
        }
        return;
      }
      const { history } = session;
      if (event.key === "ArrowUp" && cursor > 0) {
        cursor -= 1;
        input.value = history[cursor];
        event.preventDefault();
      } else if (event.key === "ArrowDown" && cursor < history.length) {
        cursor += 1;
        input.value = history[cursor] ?? "";
        event.preventDefault();
      } else if (
        event.key === "Tab" &&
        !event.shiftKey &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        complete()
      ) {
        event.preventDefault();
      } else if (event.ctrlKey && event.key.toLowerCase() === "l") {
        event.preventDefault();
        log.replaceChildren();
      } else if (
        event.ctrlKey &&
        event.key.toLowerCase() === "c" &&
        input.selectionStart === input.selectionEnd
      ) {
        event.preventDefault();
        print([echoLine(session.cwd, `${input.value}^C`)]);
        input.value = "";
        cursor = history.length;
      }
    },
    { signal }
  );

  for (const button of root.querySelectorAll<HTMLButtonElement>(
    "[data-term-run]"
  )) {
    button.addEventListener(
      "click",
      () => {
        void execute(button.dataset.termRun ?? "");
        if (finePointer.matches) {
          input.focus({ preventScroll: true });
        }
      },
      { signal }
    );
  }

  screen.addEventListener(
    "click",
    (event) => {
      const target = event.target as HTMLElement;
      if (
        finePointer.matches &&
        getSelection()?.isCollapsed !== false &&
        !target.closest("button, a, input")
      ) {
        input.focus({ preventScroll: true });
      }
    },
    { signal }
  );

  const focusInput = () => {
    if (finePointer.matches) {
      input.focus();
    }
  };
  terminalWindow?.addEventListener(
    "os:open",
    () => {
      welcome();
      focusInput();
    },
    { signal }
  );
  terminalWindow?.addEventListener("os:close", () => stopRain(true), {
    signal,
  });
  signal.addEventListener("abort", () => stopRain(true));
  if (terminalWindow && !terminalWindow.hidden) {
    welcome();
    focusInput();
  }
}

function initialiseExplorer(signal: AbortSignal) {
  const list = document.querySelector<HTMLElement>("[data-files]");
  const status = document.querySelector<HTMLElement>("[data-files-status]");
  const buttons = [
    ...document.querySelectorAll<HTMLButtonElement>("[data-sort]"),
  ];
  if (!list) {
    return;
  }
  for (const button of buttons) {
    button.addEventListener(
      "click",
      () => {
        const key = button.dataset.sort as SortKey;
        const rows = new Map<string, HTMLElement>();
        const entries: FileEntry[] = [];
        for (const row of list.querySelectorAll<HTMLElement>("li")) {
          const name = row.dataset.name ?? "";
          rows.set(name, row);
          entries.push({
            name,
            date: row.dataset.date ?? "",
            minutes: Number(row.dataset.minutes),
          });
        }
        for (const entry of sortFiles(entries, key)) {
          list.append(rows.get(entry.name) as HTMLElement);
        }
        for (const other of buttons) {
          other.setAttribute("aria-pressed", String(other === button));
        }
        if (status) {
          status.textContent = `Sorted by ${key}`;
        }
      },
      { signal }
    );
  }
}

function initialiseMusic(signal: AbortSignal) {
  const root = document.querySelector<HTMLElement>("[data-music]");
  const status = root?.querySelector<HTMLElement>("[data-music-status]");
  const win = root?.closest<HTMLElement>("[data-window]");
  if (!root || !status || !win) {
    return;
  }
  const trackButtons = [
    ...root.querySelectorAll<HTMLButtonElement>("[data-track]"),
  ];
  let master: GainLike | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let playing = false;
  let nextAt = 0;
  let current = 0;

  const stop = () => {
    playing = false;
    clearTimeout(timer);
    const context = audioContext();
    if (master && context) {
      master.gain.setValueAtTime(0, context.currentTime);
    }
    master = undefined;
    for (const button of trackButtons) {
      button.setAttribute("aria-pressed", "false");
    }
  };
  const schedule = () => {
    const context = audioContext();
    if (!playing || !master || !context) {
      return;
    }
    const track = TRACKS[current];
    scheduleTones(context, trackTones(track), nextAt, master);
    nextAt += trackDuration(track);
    timer = setTimeout(
      schedule,
      Math.max(0, (nextAt - context.currentTime - 0.5) * 1000)
    );
  };
  const play = (index: number) => {
    stop();
    const context = audioContext();
    if (!context) {
      status.textContent = "Audio is not available in this browser.";
      return;
    }
    current = index;
    master = context.createGain();
    master.gain.setValueAtTime(0.9, context.currentTime);
    master.connect(context.destination);
    nextAt = context.currentTime + 0.05;
    playing = true;
    schedule();
    trackButtons[index]?.setAttribute("aria-pressed", "true");
    status.textContent = `Now playing: ${TRACKS[index].title}`;
  };

  for (const [index, button] of trackButtons.entries()) {
    button.addEventListener("click", () => play(index), { signal });
  }
  root.querySelector("[data-music-stop]")?.addEventListener(
    "click",
    () => {
      stop();
      status.textContent = "Stopped.";
    },
    { signal }
  );
  win.addEventListener(
    "os:close",
    () => {
      if (playing) {
        stop();
        status.textContent = "Stopped.";
      }
    },
    { signal }
  );
  signal.addEventListener("abort", stop);
}

export function initialisePrograms() {
  lifecycle.controller?.abort();
  const controller = new AbortController();
  lifecycle.controller = controller;
  initialiseTerminal(controller.signal);
  initialiseExplorer(controller.signal);
  initialiseMusic(controller.signal);
}

initialisePrograms();
document.addEventListener("astro:page-load", initialisePrograms);
document.addEventListener("astro:before-swap", () =>
  lifecycle.controller?.abort()
);
