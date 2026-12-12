import {
  noteGain,
  SOUND_KEY,
  type SoundName,
  soundOn,
  soundState,
  TONES,
  toggleSound,
} from "../lib/sound";

let context: AudioContext | undefined;
let held: string | null = null;

function stored(): string | null {
  try {
    return localStorage.getItem(SOUND_KEY);
  } catch {
    return held;
  }
}

/**
Plays one of the egg sounds, only when the visitor has turned sound on. Call it
only from something the visitor did, never on page load.
*/
export function play(name: SoundName): void {
  if (!soundOn(stored()) || typeof AudioContext === "undefined") return;
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
  const start = context.currentTime + 0.01;
  for (const note of TONES[name]) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    const from = start + note.at;
    osc.type = note.wave;
    osc.frequency.value = note.frequency;
    gain.gain.setValueAtTime(0, from);
    gain.gain.linearRampToValueAtTime(noteGain(note), from + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, from + note.length);
    osc.connect(gain).connect(context.destination);
    osc.start(from);
    osc.stop(from + note.length + 0.02);
  }
}

/** Wires the footer's sound button, which stays hidden without scripts. */
export function initSoundToggle(): void {
  const button = document.querySelector<HTMLButtonElement>("[data-sound]");
  if (!button) return;
  const show = () => {
    const on = soundOn(stored());
    button.setAttribute("aria-pressed", String(on));
    const state = button.querySelector("[data-sound-state]");
    if (state) state.textContent = soundState(on);
  };
  show();
  button.hidden = false;
  button.addEventListener("click", () => {
    held = toggleSound(stored());
    try {
      localStorage.setItem(SOUND_KEY, held);
    } catch {
      // Without storage the choice lasts until the page is left.
    }
    show();
    play("toggle");
  });
}
