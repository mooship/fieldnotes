import {
  allowedSizes,
  type Board,
  chord,
  createBoard,
  describeTile,
  dig,
  flagAnnouncementDue,
  formatTime,
  moveIndex,
  parseSize,
  readBest,
  recordBest,
  rocksLeft,
  rocksLeftText,
  type SizeId,
  saveBest,
  seededRandom,
  sizeById,
  tileState,
  toggleFlag,
} from "../lib/digsite";
import { playSound, type SoundName } from "../lib/sound";
import { audioContext } from "./audio";
import { appearanceStorage } from "./settings";

const LONG_PRESS_MS = 500;
const DOUBLE_TAP_MS = 450;
const MOVE_TOLERANCE = 10;
const NAVIGATION_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
]);

const GLYPHS = {
  flag: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="dig-pole" d="M6.5 3v18"/><path class="dig-drop" d="M6.5 11l4.4-5.4a5.4 5.4 0 1 1 0 10.8z"/></svg>',
  rock: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="dig-rock" d="M3.5 18l2.5-8 5-4.5 6 2 3.5 5.5-2.5 5.5z"/><path class="dig-facet" d="M6 10l5-4.5 1 5z"/></svg>',
  wrong:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="dig-pole" d="M6.5 3v18"/><path class="dig-drop" d="M6.5 11l4.4-5.4a5.4 5.4 0 1 1 0 10.8z"/><path class="dig-cross" d="M5 5l14 14M19 5L5 19"/></svg>',
  fossil:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="dig-shaft" d="M7 17L17 7"/><circle class="dig-bone" cx="4.9" cy="15.4" r="2.5"/><circle class="dig-bone" cx="8.6" cy="19.1" r="2.5"/><circle class="dig-bone" cx="15.4" cy="4.9" r="2.5"/><circle class="dig-bone" cx="19.1" cy="8.6" r="2.5"/><path class="dig-shaft-fill" d="M7 17L17 7"/></svg>',
} as const;

const state: { controller: AbortController | undefined } = {
  controller: undefined,
};

function soundIsOn(): boolean {
  const toggle = document.querySelector<HTMLElement>("[data-sound-toggle]");
  return (
    Boolean(toggle) &&
    toggle?.hidden === false &&
    toggle.getAttribute("aria-pressed") === "true"
  );
}

function play(name: SoundName) {
  if (!soundIsOn()) {
    return;
  }
  const context = audioContext();
  if (context) {
    playSound(context, name);
  }
}

function initialiseDigSite(signal: AbortSignal) {
  const root = document.querySelector<HTMLElement>("[data-digsite]");
  const win = root?.closest<HTMLElement>("[data-window]");
  const grid = root?.querySelector<HTMLElement>("[data-dig-grid]");
  const field = root?.querySelector<HTMLElement>("[data-dig-field]");
  const leftOut = root?.querySelector<HTMLElement>("[data-dig-left]");
  const timeOut = root?.querySelector<HTMLElement>("[data-dig-time]");
  const message = root?.querySelector<HTMLElement>("[data-dig-message]");
  const bestOut = root?.querySelector<HTMLElement>("[data-dig-best]");
  const status = root?.querySelector<HTMLElement>("[data-dig-status]");
  const newButton = root?.querySelector<HTMLButtonElement>("[data-dig-new]");
  const flagButton = root?.querySelector<HTMLButtonElement>(
    "[data-dig-flag-mode]"
  );
  if (
    !root ||
    !win ||
    !grid ||
    !field ||
    !leftOut ||
    !timeOut ||
    !message ||
    !bestOut ||
    !status ||
    !newButton ||
    !flagButton
  ) {
    return;
  }

  const narrow = matchMedia("(max-width: 599px)");
  const storage = appearanceStorage();
  let best = readBest(storage);
  let sizeId: SizeId = "small";
  let board: Board = createBoard(sizeById(sizeId));
  let tiles: HTMLButtonElement[] = [];
  let focusIndex = 0;
  let flagMode = false;
  let flagChanges = 0;
  let suppressClick = false;
  let lastPointer = "mouse";
  let lastTap = { index: -1, time: 0 };
  let press: { timer: number; x: number; y: number } | undefined;
  const clock: { elapsed: number; since: number | undefined; id?: number } = {
    elapsed: 0,
    since: undefined,
  };

  const say = (text: string) => {
    status.textContent = text;
  };
  const show = (text: string, bone = false) => {
    message.textContent = text;
    if (bone) {
      const mark = document.createElement("span");
      mark.className = "dig-mark";
      mark.innerHTML = GLYPHS.fossil;
      message.prepend(mark);
    }
  };

  const elapsedSeconds = () =>
    Math.floor(
      (clock.elapsed +
        (clock.since === undefined ? 0 : performance.now() - clock.since)) /
        1000
    );
  const showTime = () => {
    timeOut.textContent = formatTime(elapsedSeconds());
  };
  const pauseClock = () => {
    if (clock.since !== undefined) {
      clock.elapsed += performance.now() - clock.since;
      clock.since = undefined;
    }
    window.clearInterval(clock.id);
    clock.id = undefined;
  };
  const resumeClock = () => {
    if (board.status !== "playing" || win.hidden) {
      return;
    }
    if (clock.since === undefined) {
      clock.since = performance.now();
    }
    window.clearInterval(clock.id);
    clock.id = window.setInterval(() => {
      if (win.hidden) {
        pauseClock();
      } else {
        showTime();
      }
    }, 500);
    showTime();
  };
  const resetClock = () => {
    pauseClock();
    clock.elapsed = 0;
    showTime();
  };

  const showBest = () => {
    const parts = allowedSizes(narrow.matches).map((size) => {
      const seconds = best[size.id];
      return `${size.name} ${seconds === undefined ? "none yet" : formatTime(seconds)}`;
    });
    bestOut.textContent = `Best times: ${parts.join(", ")}`;
  };

  const showLeft = () => {
    leftOut.textContent = String(rocksLeft(board));
  };

  const paint = (index: number) => {
    const tile = tiles[index];
    const tileKind = tileState(board, index);
    const { count } = board.cells[index];
    tile.dataset.state = tileKind;
    tile.setAttribute("aria-label", describeTile(board, index));
    if (tileKind === "dug" && count > 0) {
      tile.dataset.count = String(count);
      tile.textContent = String(count);
      return;
    }
    tile.removeAttribute("data-count");
    if (tileKind === "flagged") {
      tile.innerHTML = GLYPHS.flag;
    } else if (tileKind === "rock" || tileKind === "blown") {
      tile.innerHTML = GLYPHS.rock;
    } else if (tileKind === "wrong") {
      tile.innerHTML = GLYPHS.wrong;
    } else if (tileKind === "fossil") {
      tile.innerHTML = GLYPHS.fossil;
    } else {
      tile.replaceChildren();
    }
  };

  const setFocusIndex = (index: number) => {
    tiles[focusIndex]?.setAttribute("tabindex", "-1");
    focusIndex = index;
    tiles[focusIndex]?.setAttribute("tabindex", "0");
  };

  const syncScrollCue = () => {
    const max = field.scrollWidth - field.clientWidth;
    field.classList.toggle("can-scroll-start", field.scrollLeft > 1);
    field.classList.toggle("can-scroll-end", field.scrollLeft < max - 1);
  };

  const build = () => {
    const spec = sizeById(sizeId);
    board = createBoard(spec);
    grid.dataset.size = spec.id;
    grid.style.setProperty("--cols", String(spec.cols));
    grid.setAttribute("aria-rowcount", String(spec.rows));
    grid.setAttribute("aria-colcount", String(spec.cols));
    grid.setAttribute(
      "aria-label",
      `Dig site, ${spec.cols} by ${spec.rows}, ${spec.rocks} rocks`
    );
    tiles = [];
    const rows: HTMLElement[] = [];
    for (let row = 0; row < spec.rows; row += 1) {
      const line = document.createElement("div");
      line.setAttribute("role", "row");
      line.className = "dig-row";
      for (let col = 0; col < spec.cols; col += 1) {
        const index = row * spec.cols + col;
        const cell = document.createElement("div");
        cell.setAttribute("role", "gridcell");
        const tile = document.createElement("button");
        tile.type = "button";
        tile.className = "dig-tile";
        tile.dataset.index = String(index);
        tile.tabIndex = -1;
        tiles.push(tile);
        cell.append(tile);
        line.append(cell);
      }
      rows.push(line);
    }
    grid.replaceChildren(...rows);
    focusIndex = Math.min(focusIndex, tiles.length - 1);
    tiles[focusIndex].tabIndex = 0;
    for (let index = 0; index < tiles.length; index += 1) {
      paint(index);
    }
    flagChanges = 0;
    resetClock();
    showLeft();
    showBest();
    show("Dig any tile to begin. The first dig is always safe.");
    syncScrollCue();
  };

  const newDig = (announce = true) => {
    build();
    if (announce) {
      say("New dig ready");
    }
  };

  const finish = () => {
    pauseClock();
    showTime();
    if (board.status === "won") {
      const seconds = Math.max(1, elapsedSeconds());
      const result = recordBest(best, sizeId, seconds);
      best = result.best;
      if (result.improved) {
        saveBest(storage, best);
      }
      showBest();
      const name = sizeById(sizeId).name;
      const text = `Fossils found in ${formatTime(seconds)}.${
        result.improved ? ` A new best for ${name}.` : ""
      }`;
      show(text, true);
      say(`You win. ${text}`);
      play("win");
    } else {
      const text = "Crumble. A rock gave way. Start a new dig to try again.";
      show(text);
      say(text);
      play("lose");
    }
  };

  const settle = (before: Board["status"], changed: number[]) => {
    for (const index of changed) {
      paint(index);
    }
    showLeft();
    if (before === "ready" && board.status === "playing") {
      clock.elapsed = 0;
      clock.since = performance.now();
      resumeClock();
      const text = `Dig started. ${board.rocks} rocks hidden.`;
      show(text);
      say(text);
    }
    if (board.status === "won" || board.status === "lost") {
      finish();
    }
  };

  const digAt = (index: number) => {
    const before = board.status;
    const random =
      before === "ready"
        ? seededRandom(Math.floor(Math.random() * 2 ** 32))
        : () => 0;
    const changed = dig(board, index, random);
    if (changed.length > 0 && board.status === "playing") {
      play("dig");
    }
    settle(before, changed);
  };

  const flagAt = (index: number) => {
    if (!toggleFlag(board, index)) {
      return;
    }
    paint(index);
    showLeft();
    flagChanges += 1;
    if (flagAnnouncementDue(flagChanges)) {
      say(rocksLeftText(rocksLeft(board)));
    }
  };

  const chordAt = (index: number) => {
    const before = board.status;
    settle(before, chord(board, index));
  };

  const indexOf = (target: EventTarget | null) => {
    const tile = (target as HTMLElement | null)?.closest<HTMLElement>(
      ".dig-tile"
    );
    return tile ? Number(tile.dataset.index) : -1;
  };

  const activate = (index: number, fromKeyboard: boolean) => {
    if (board.status === "won" || board.status === "lost") {
      return;
    }
    if (board.cells[index].dug) {
      const quick =
        lastTap.index === index &&
        performance.now() - lastTap.time < DOUBLE_TAP_MS;
      if (fromKeyboard || quick) {
        lastTap = { index: -1, time: 0 };
        chordAt(index);
      } else {
        lastTap = { index, time: performance.now() };
      }
      return;
    }
    lastTap = { index: -1, time: 0 };
    if (flagMode) {
      flagAt(index);
    } else {
      digAt(index);
    }
  };

  const cancelPress = () => {
    if (press) {
      window.clearTimeout(press.timer);
      press = undefined;
    }
  };

  const setFlagMode = (on: boolean) => {
    flagMode = on;
    flagButton.setAttribute("aria-pressed", String(on));
    field.classList.toggle("is-flag-mode", on);
  };

  const applySize = () => {
    const narrowNow = narrow.matches;
    for (const option of root.querySelectorAll<HTMLElement>(
      "[data-dig-size-option]"
    )) {
      const hide = narrowNow && option.dataset.digSizeOption === "large";
      option.hidden = hide;
    }
    if (narrowNow && sizeId === "large") {
      sizeId = "medium";
      const radio = root.querySelector<HTMLInputElement>(
        'input[name="dig-size"][value="medium"]'
      );
      if (radio) {
        radio.checked = true;
      }
      newDig();
    } else {
      showBest();
    }
  };

  grid.addEventListener(
    "click",
    (event) => {
      const index = indexOf(event.target);
      if (index < 0) {
        return;
      }
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      activate(index, event.detail === 0);
    },
    { signal }
  );
  grid.addEventListener(
    "contextmenu",
    (event) => {
      event.preventDefault();
      const index = indexOf(event.target);
      if (index >= 0 && lastPointer !== "touch") {
        flagAt(index);
      }
    },
    { signal }
  );
  grid.addEventListener(
    "pointerdown",
    (event) => {
      lastPointer = event.pointerType;
      suppressClick = false;
      cancelPress();
      const index = indexOf(event.target);
      if (event.pointerType !== "touch" || index < 0) {
        return;
      }
      press = {
        x: event.clientX,
        y: event.clientY,
        timer: window.setTimeout(() => {
          press = undefined;
          suppressClick = true;
          if ("vibrate" in navigator) {
            navigator.vibrate(10);
          }
          flagAt(index);
        }, LONG_PRESS_MS),
      };
    },
    { signal }
  );
  grid.addEventListener(
    "pointermove",
    (event) => {
      if (
        press &&
        Math.hypot(event.clientX - press.x, event.clientY - press.y) >
          MOVE_TOLERANCE
      ) {
        cancelPress();
      }
    },
    { signal }
  );
  for (const name of ["pointerup", "pointercancel"]) {
    grid.addEventListener(name, cancelPress, { signal });
  }
  grid.addEventListener(
    "focusin",
    (event) => {
      const index = indexOf(event.target);
      if (index >= 0 && index !== focusIndex) {
        setFocusIndex(index);
      }
    },
    { signal }
  );
  grid.addEventListener(
    "keydown",
    (event) => {
      const index = indexOf(event.target);
      if (index < 0 || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (NAVIGATION_KEYS.has(event.key)) {
        event.preventDefault();
        tiles[moveIndex(board, index, event.key)].focus();
      } else if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        flagAt(index);
      } else if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        newDig();
        tiles[focusIndex].focus();
      }
    },
    { signal }
  );

  newButton.addEventListener("click", () => newDig(), { signal });
  flagButton.addEventListener("click", () => setFlagMode(!flagMode), {
    signal,
  });
  for (const radio of root.querySelectorAll<HTMLInputElement>(
    'input[name="dig-size"]'
  )) {
    radio.addEventListener(
      "change",
      () => {
        sizeId = parseSize(radio.value);
        newDig();
      },
      { signal }
    );
  }
  narrow.addEventListener("change", applySize, { signal });
  field.addEventListener("scroll", syncScrollCue, { signal, passive: true });
  const sizeWatcher = new ResizeObserver(syncScrollCue);
  sizeWatcher.observe(field);
  win.addEventListener("os:open", resumeClock, { signal });
  win.addEventListener("os:close", pauseClock, { signal });
  signal.addEventListener("abort", () => {
    sizeWatcher.disconnect();
    cancelPress();
    pauseClock();
  });

  build();
  applySize();
}

function initialise() {
  state.controller?.abort();
  const controller = new AbortController();
  state.controller = controller;
  initialiseDigSite(controller.signal);
}

initialise();
document.addEventListener("astro:page-load", initialise);
document.addEventListener("astro:before-swap", () => state.controller?.abort());
