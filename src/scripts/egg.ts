import {
  advanceSequence,
  CHEATS,
  chickenWalks,
  hkLine,
  isJacarandaSeason,
  isTypingTarget,
  KONAMI,
  PETAL_PASS_SECONDS,
  petal,
} from "../lib/easter-eggs";
import { stepDigits, tauntFor } from "../lib/taunts";
import { initSoundToggle, play } from "./sound";

console.log(
  "You found the console. The source is at https://github.com/mooship/timothybrits and there are a few hidden words: try typing one."
);

const strip = document.querySelector<HTMLElement>(".sheet-strip span");
const label = strip?.textContent ?? "";
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let stripTimer: number | undefined;

/** Swaps the sheet strip's label for a moment, then puts it back. */
function relabel(text: string, ms: number): void {
  if (!strip) return;
  clearTimeout(stripTimer);
  strip.textContent = text;
  stripTimer = window.setTimeout(() => {
    strip.textContent = label;
  }, ms);
}

let plotTimer: number | undefined;
let hkCount = 0;
let raiseWait: MutationObserver | undefined;

/**
Raises the island if it is flat, then sends `event` to the stage once the 3D
model is up, and calls `then` after it. Does nothing where the map has no 3D
view.
*/
function whenRaised(event: string, then?: (stage: HTMLElement) => void): void {
  const stage = document.querySelector<HTMLElement>("[data-island-stage]");
  const raise = document.querySelector<HTMLElement>("[data-island-raise]");
  if (!stage || !raise || raise.hidden) return;
  const send = () => {
    stage.dispatchEvent(new Event(event));
    then?.(stage);
  };
  if (stage.hasAttribute("data-raised")) {
    send();
    return;
  }
  if (raiseWait) return;
  const stop = () => {
    raiseWait?.disconnect();
    raiseWait = undefined;
  };
  raiseWait = new MutationObserver(() => {
    if (raise.hidden) {
      stop();
      return;
    }
    if (!stage.hasAttribute("data-raised")) return;
    stop();
    send();
  });
  raiseWait.observe(stage, { attributeFilter: ["data-raised"] });
  raiseWait.observe(raise, { attributeFilter: ["hidden"] });
  raise.click();
}

const WORDS: Record<string, () => void> = {
  survey() {
    clearTimeout(plotTimer);
    document.documentElement.classList.add("plotting");
    relabel("Field book", 1500);
    plotTimer = window.setTimeout(() => {
      document.documentElement.classList.remove("plotting");
    }, 1500);
    play("plot");
  },
  sophon() {
    relabel("Chaotic era", 7500);
    if (!still) void import("./suns").then(({ crossSuns }) => crossSuns());
    play("suns");
  },
  hk47() {
    hkCount += 1;
    const line = hkLine(hkCount);
    void import("./toast").then(({ say }) => say(line, "HK-47"));
    play("droid");
  },
  1989() {
    void import("./globe").then(({ showGlobe }) => {
      if (!showGlobe(still)) return;
      void import("./toast").then(({ say }) => say("The world in 1989"));
    });
  },
  voxel() {
    whenRaised("island-voxel");
  },
  2004() {
    whenRaised("island-2004", (stage) => {
      if (stage.dataset.era !== "2004") return;
      void import("./toast").then(({ say }) => say("Bloom: maximum", "2004"));
    });
  },
};
for (const [word, amount] of Object.entries(CHEATS)) {
  WORDS[word] = () => {
    void import("./simoleons").then(({ addSimoleons }) =>
      addSimoleons(amount, still)
    );
    play("coin");
  };
}

const sequences: [readonly string[], () => void][] = [
  ...Object.entries(WORDS).map(([word, run]): [string[], () => void] => [
    [...word],
    run,
  ]),
  [
    KONAMI,
    () =>
      void import("./star-map").then(({ openStarMap }) => openStarMap(still)),
  ],
];
const progress = sequences.map(() => 0);
let digits = "";
let digitTimer: number | undefined;

document.addEventListener("keydown", (event) => {
  if (
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.repeat ||
    isTypingTarget(event.target as HTMLElement | null)
  ) {
    return;
  }
  let finished = false;
  sequences.forEach(([keys, run], index) => {
    const next = advanceSequence(progress[index] ?? 0, event.key, keys);
    progress[index] = next < keys.length ? next : 0;
    if (next < keys.length) return;
    finished = true;
    run();
  });
  if (finished) {
    // A word with digits in it, such as 1989, is not also a taunt number.
    digits = "";
    clearTimeout(digitTimer);
    return;
  }
  if (event.key === "Shift") return;
  digits = stepDigits(digits, event.key);
  clearTimeout(digitTimer);
  if (!digits) return;
  digitTimer = window.setTimeout(() => {
    const line = tauntFor(digits);
    const number = Number(digits);
    digits = "";
    if (!line) return;
    void import("./toast").then(({ say }) => say(line, `Taunt ${number}`));
    play("taunt");
  }, 700);
});

const PETALS = 14;
const PETALS_KEY = "timothybrits:petals";

/** True the first time it is asked in a browser session, and when storage is off. */
function firstThisSession(key: string): boolean {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
  } catch {
    // Without storage every page gets its one short pass.
  }
  return true;
}

// One short fall of petals per session, gone within PETAL_PASS_SECONDS.
if (isJacarandaSeason(new Date()) && !still && firstThisSession(PETALS_KEY)) {
  const layer = document.createElement("div");
  layer.className = "petals no-print";
  layer.setAttribute("aria-hidden", "true");
  for (let i = 0; i < PETALS; i++) {
    const p = petal(i, PETALS);
    const el = document.createElement("span");
    el.style.setProperty("--left", `${p.left}vw`);
    el.style.setProperty("--drift", `${p.drift}vw`);
    el.style.setProperty("--delay", `${p.delay}s`);
    el.style.setProperty("--duration", `${p.duration}s`);
    el.style.setProperty("--size", `${p.size}px`);
    layer.append(el);
  }
  document.body.append(layer);
  window.setTimeout(() => layer.remove(), PETAL_PASS_SECONDS * 1000);
}

initSoundToggle();

const fieldNote = document.querySelector<HTMLElement>("[data-field-note]");
if (fieldNote) {
  void import("./field-note").then(({ showFieldNote }) =>
    showFieldNote(fieldNote)
  );
}

if (
  !still &&
  document.querySelector("[data-island]") &&
  chickenWalks(Math.random)
) {
  window.setTimeout(
    () => void import("./chicken").then(({ walkChicken }) => walkChicken()),
    4000
  );
}
