import { nextFieldNote } from "../lib/field-notes";

/** Fills the home page's field note. Loaded only where the note is on the page. */
export function showFieldNote(note: HTMLElement): void {
  const text = note.querySelector(".field-note-text");
  if (!text) return;
  try {
    text.textContent = nextFieldNote(Math.random, sessionStorage);
    note.classList.add("ready");
  } catch {
    // With storage blocked the line stays empty, as it is without scripts.
  }
}
