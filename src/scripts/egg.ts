import {
  advanceSequence,
  isJacarandaSeason,
  isTypingTarget,
  petal,
} from "../lib/easter-eggs";
import { nextFieldNote } from "../lib/field-notes";

console.log(
  "You found the console. The source is at https://github.com/mooship/timothybrits and there is a hidden word: try typing it."
);

const WORD = [..."survey"];
const strip = document.querySelector<HTMLElement>(".sheet-strip span");
const label = strip?.textContent ?? "";
let progress = 0;
let timer: number | undefined;

document.addEventListener("keydown", (event) => {
  if (
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    isTypingTarget(event.target as HTMLElement | null)
  ) {
    return;
  }
  progress = advanceSequence(progress, event.key, WORD);
  if (progress < WORD.length) return;
  progress = 0;
  clearTimeout(timer);
  document.documentElement.classList.add("plotting");
  if (strip) strip.textContent = "Field book";
  timer = window.setTimeout(() => {
    document.documentElement.classList.remove("plotting");
    if (strip) strip.textContent = label;
  }, 1500);
});

const PETALS = 14;

if (
  isJacarandaSeason(new Date()) &&
  !matchMedia("(prefers-reduced-motion: reduce)").matches
) {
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
}

const fieldNote = document.querySelector<HTMLElement>("[data-field-note]");
const fieldNoteText = fieldNote?.querySelector(".field-note-text");
if (fieldNote && fieldNoteText) {
  fieldNoteText.textContent = nextFieldNote(Math.random, sessionStorage);
  fieldNote.classList.add("ready");
}
