import { describe, expect, it } from "vitest";
import {
  noteGain,
  SOUND_KEY,
  soundOn,
  soundState,
  TONES,
  toggleSound,
} from "./sound";

describe("soundOn", () => {
  it("is off unless the stored value says on", () => {
    expect(soundOn(null)).toBe(false);
    expect(soundOn("off")).toBe(false);
    expect(soundOn("yes")).toBe(false);
    expect(soundOn("on")).toBe(true);
  });
});

describe("toggleSound", () => {
  it("flips the stored value", () => {
    expect(toggleSound(null)).toBe("on");
    expect(toggleSound("off")).toBe("on");
    expect(toggleSound("on")).toBe("off");
  });
});

describe("soundState", () => {
  it("names the current state", () => {
    expect(soundState(true)).toBe("on");
    expect(soundState(false)).toBe("off");
  });
});

describe("TONES", () => {
  it("keeps every sound short and quiet", () => {
    for (const notes of Object.values(TONES)) {
      expect(notes.length).toBeGreaterThan(0);
      const end = Math.max(...notes.map((n) => n.at + n.length));
      expect(end).toBeLessThanOrEqual(1);
      for (const note of notes) {
        expect(note.frequency).toBeGreaterThan(80);
        expect(note.frequency).toBeLessThan(4000);
        expect(noteGain(note)).toBeLessThanOrEqual(0.06);
      }
    }
  });
});

describe("noteGain", () => {
  it("softens harsh waveforms", () => {
    const base = { at: 0, length: 0.1, frequency: 440 };
    expect(noteGain({ ...base, wave: "square" })).toBeLessThan(
      noteGain({ ...base, wave: "sine" })
    );
    expect(noteGain({ ...base, wave: "triangle" })).toBe(
      noteGain({ ...base, wave: "sine" })
    );
  });
});

it("stores the choice under one key", () => {
  expect(SOUND_KEY).toBe("sound");
});
