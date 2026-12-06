import type { Tone } from "./sound";

export interface Voice {
  type: Tone["type"];
  gain: number;
  notes: (string | null)[];
}

export interface Track {
  title: string;
  bpm: number;
  voices: Voice[];
}

const SEMITONES: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

/** Equal temperament, A4 = 440Hz: "C4", "F#3" and "Bb3" style names. */
export function noteFrequency(note: string): number {
  const match = /^([A-G])([#b]?)(\d)$/.exec(note);
  if (!match) {
    throw new Error(`Bad note: ${note}`);
  }
  const [, letter, accidental, octave] = match;
  const shift = accidental === "#" ? 1 : accidental === "b" ? -1 : 0;
  const semitonesFromC0 = Number(octave) * 12 + SEMITONES[letter] + shift;
  return 440 * 2 ** ((semitonesFromC0 - 57) / 12);
}

const stepSeconds = (track: Track) => 60 / track.bpm / 2;

export function trackDuration(track: Track): number {
  return track.voices[0].notes.length * stepSeconds(track);
}

/** One pass of a track as tones, eighth-note steps from the tempo. */
export function trackTones(track: Track): Tone[] {
  const step = stepSeconds(track);
  const tones: Tone[] = [];
  for (const voice of track.voices) {
    voice.notes.forEach((note, index) => {
      if (note) {
        tones.push({
          frequency: noteFrequency(note),
          start: index * step,
          duration: step * 0.9,
          gain: voice.gain,
          type: voice.type,
        });
      }
    });
  }
  return tones;
}

const R = null;

/** Original loops written for this site. */
export const TRACKS: Track[] = [
  {
    title: "Codec Standby",
    bpm: 72,
    voices: [
      {
        type: "triangle",
        gain: 0.05,
        notes: ["A3", R, R, R, "E4", R, R, R, "C4", R, R, R, "G3", R, R, R],
      },
      {
        type: "sine",
        gain: 0.04,
        notes: ["A2", R, R, R, R, R, R, R, "F2", R, R, R, R, R, R, R],
      },
    ],
  },
  {
    title: "Desert Run",
    bpm: 150,
    voices: [
      {
        type: "square",
        gain: 0.035,
        notes: [
          "E4",
          "G4",
          "A4",
          R,
          "E4",
          "G4",
          "B4",
          R,
          "E4",
          "G4",
          "A4",
          R,
          "D5",
          "B4",
          "A4",
          "G4",
        ],
      },
      {
        type: "triangle",
        gain: 0.05,
        notes: [
          "E2",
          R,
          "E2",
          R,
          "G2",
          R,
          "G2",
          R,
          "A2",
          R,
          "A2",
          R,
          "B2",
          R,
          "B2",
          R,
        ],
      },
    ],
  },
  {
    title: "Night Shift",
    bpm: 96,
    voices: [
      {
        type: "square",
        gain: 0.03,
        notes: [
          "D4",
          R,
          "F4",
          R,
          "A4",
          R,
          "F4",
          R,
          "C4",
          R,
          "E4",
          R,
          "G4",
          R,
          "E4",
          R,
        ],
      },
      {
        type: "triangle",
        gain: 0.05,
        notes: ["D2", R, R, R, "D2", R, R, R, "C2", R, R, R, "C2", R, R, R],
      },
    ],
  },
];
