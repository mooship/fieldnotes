import { navigate } from "astro:transitions/client";
import { type FileEntry, type SortKey, sortFiles } from "../lib/explorer";
import {
  type GameInput,
  type GameState,
  newGame,
  renderGame,
  step,
} from "../lib/invaders";
import { TRACKS, trackDuration, trackTones } from "../lib/music";
import { type GainLike, scheduleTones } from "../lib/sound";
import { runCommand, type TerminalContext } from "../lib/terminal";
import { audioContext } from "./audio";

const lifecycle: { controller: AbortController | undefined } = {
  controller: undefined,
};

function initialiseTerminal(signal: AbortSignal) {
  const root = document.querySelector<HTMLElement>("[data-terminal]");
  const log = root?.querySelector<HTMLElement>("[data-term-log]");
  const form = root?.querySelector<HTMLFormElement>("[data-term-form]");
  const input = root?.querySelector<HTMLInputElement>("[data-term-input]");
  if (!root || !log || !form || !input) {
    return;
  }
  const context = JSON.parse(root.dataset.context ?? "{}") as TerminalContext;
  const history: string[] = [];
  let cursor = 0;

  const print = (lines: string[], prompt = false) => {
    for (const line of lines) {
      const row = document.createElement("p");
      row.textContent = prompt ? `$ ${line}` : line;
      log.append(row);
    }
    log.scrollTop = log.scrollHeight;
  };
  print(["Timothy Brits terminal. Type help."]);

  form.addEventListener(
    "submit",
    (event) => {
      event.preventDefault();
      const value = input.value;
      input.value = "";
      if (value.trim()) {
        history.push(value);
        cursor = history.length;
      }
      print([value], true);
      const result = runCommand(value, context);
      print(result.lines);
      const { action } = result;
      if (action?.type === "clear") {
        log.replaceChildren();
      } else if (action?.type === "open-window") {
        document.dispatchEvent(
          new CustomEvent("os:request-open", { detail: { id: action.id } })
        );
      } else if (action?.type === "navigate") {
        navigate(action.path);
      } else if (action?.type === "sound") {
        document.dispatchEvent(
          new CustomEvent("timothybrits:sound", {
            detail: { enabled: action.enabled },
          })
        );
      }
    },
    { signal }
  );

  input.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "ArrowUp" && cursor > 0) {
        cursor -= 1;
        input.value = history[cursor];
        event.preventDefault();
      } else if (event.key === "ArrowDown" && cursor < history.length) {
        cursor += 1;
        input.value = history[cursor] ?? "";
        event.preventDefault();
      }
    },
    { signal }
  );

  const terminalWindow = root.closest<HTMLElement>("[data-window]");
  terminalWindow?.addEventListener("os:open", () => input.focus(), { signal });
  if (terminalWindow && !terminalWindow.hidden) {
    input.focus();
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

function initialiseGame(signal: AbortSignal) {
  const root = document.querySelector<HTMLElement>("[data-game]");
  const field = root?.querySelector<HTMLElement>("[data-game-board]");
  const board = root?.querySelector<HTMLElement>("[data-game-text]");
  const status = root?.querySelector<HTMLElement>("[data-game-status]");
  const win = root?.closest<HTMLElement>("[data-window]");
  if (!root || !field || !board || !status || !win) {
    return;
  }
  let game: GameState = newGame();
  let queued: GameInput = "none";
  let timer: ReturnType<typeof setInterval> | undefined;

  const draw = () => {
    board.textContent = renderGame(game).join("\n");
  };
  const announce = () => {
    const note =
      game.status === "won"
        ? " You won."
        : game.status === "lost"
          ? " Game over."
          : "";
    status.textContent = `Score ${game.score}.${note}`;
  };
  const pause = () => {
    clearInterval(timer);
    timer = undefined;
  };
  const start = () => {
    pause();
    if (game.status !== "playing") {
      game = newGame();
    }
    draw();
    announce();
    timer = setInterval(() => {
      if (win.hidden) {
        pause();
        return;
      }
      const before = `${game.score}${game.status}`;
      game = step(game, queued);
      queued = "none";
      draw();
      if (`${game.score}${game.status}` !== before) {
        announce();
      }
      if (game.status !== "playing") {
        pause();
      }
    }, 280);
  };

  for (const button of root.querySelectorAll<HTMLButtonElement>(
    "[data-game-action]"
  )) {
    button.addEventListener(
      "click",
      () => {
        const action = button.dataset.gameAction;
        if (action === "start") {
          start();
        } else if (action === "pause") {
          pause();
          status.textContent = "Paused.";
        } else {
          queued = action as GameInput;
        }
      },
      { signal }
    );
  }
  field.addEventListener(
    "keydown",
    (event) => {
      const keys: Record<string, GameInput> = {
        ArrowLeft: "left",
        ArrowRight: "right",
        " ": "fire",
      };
      if (keys[event.key]) {
        queued = keys[event.key];
        event.preventDefault();
      } else if (event.key.toLowerCase() === "p") {
        pause();
        status.textContent = "Paused.";
      }
    },
    { signal }
  );
  draw();
  signal.addEventListener("abort", pause);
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
  const observer = new MutationObserver(() => {
    if (win.hidden && playing) {
      stop();
      status.textContent = "Stopped.";
    }
  });
  observer.observe(win, { attributes: true, attributeFilter: ["hidden"] });
  signal.addEventListener("abort", () => {
    observer.disconnect();
    stop();
  });
}

export function initialisePrograms() {
  lifecycle.controller?.abort();
  const controller = new AbortController();
  lifecycle.controller = controller;
  initialiseTerminal(controller.signal);
  initialiseExplorer(controller.signal);
  initialiseGame(controller.signal);
  initialiseMusic(controller.signal);
}

initialisePrograms();
document.addEventListener("astro:page-load", initialisePrograms);
document.addEventListener("astro:before-swap", () =>
  lifecycle.controller?.abort()
);
