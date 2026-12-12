/** Where the visitor's sound choice is kept, in this browser only. */
export const SOUND_KEY = "sound";

/** Sound is off until a visitor turns it on. */
export function soundOn(raw: string | null): boolean {
  return raw === "on";
}

/** The value to store after the toggle is pressed. */
export function toggleSound(raw: string | null): "on" | "off" {
  return soundOn(raw) ? "off" : "on";
}

/** The word shown beside the sound button's name. */
export function soundState(on: boolean): "on" | "off" {
  return on ? "on" : "off";
}

export interface Note {
  /** Seconds after the sound starts. */
  at: number;
  /** Seconds the note lasts. */
  length: number;
  /** Pitch in Hz. */
  frequency: number;
  wave: "sine" | "triangle" | "square";
}

export type SoundName = "plot" | "suns" | "coin" | "taunt" | "droid" | "toggle";

/** Tiny synthesised blips, one per egg. Nothing is a recording. */
export const TONES: Readonly<Record<SoundName, readonly Note[]>> = {
  plot: [
    { at: 0, length: 0.08, frequency: 660, wave: "triangle" },
    { at: 0.09, length: 0.08, frequency: 880, wave: "triangle" },
  ],
  suns: [
    { at: 0, length: 0.5, frequency: 392, wave: "sine" },
    { at: 0.12, length: 0.5, frequency: 494, wave: "sine" },
    { at: 0.24, length: 0.6, frequency: 587, wave: "sine" },
  ],
  coin: [
    { at: 0, length: 0.07, frequency: 988, wave: "square" },
    { at: 0.07, length: 0.22, frequency: 1319, wave: "square" },
  ],
  taunt: [
    { at: 0, length: 0.1, frequency: 523, wave: "triangle" },
    { at: 0.12, length: 0.14, frequency: 392, wave: "triangle" },
  ],
  droid: [
    { at: 0, length: 0.05, frequency: 1200, wave: "square" },
    { at: 0.07, length: 0.05, frequency: 900, wave: "square" },
    { at: 0.14, length: 0.08, frequency: 1500, wave: "square" },
  ],
  toggle: [{ at: 0, length: 0.06, frequency: 740, wave: "sine" }],
};

/** Peak volume for a note: quiet, and quieter still for a buzzy square wave. */
export function noteGain(note: Note): number {
  return note.wave === "square" ? 0.025 : 0.06;
}
