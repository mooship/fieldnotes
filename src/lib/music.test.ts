import { describe, expect, it } from "vitest";
import { noteFrequency, TRACKS, trackDuration, trackTones } from "./music";

describe("noteFrequency", () => {
  it("maps note names to equal-tempered frequencies", () => {
    expect(noteFrequency("A4")).toBeCloseTo(440, 5);
    expect(noteFrequency("A5")).toBeCloseTo(880, 5);
    expect(noteFrequency("C4")).toBeCloseTo(261.63, 1);
    expect(noteFrequency("F#3")).toBeCloseTo(185, 0);
    expect(noteFrequency("Bb3")).toBeCloseTo(233.08, 1);
  });

  it("rejects a malformed note", () => {
    expect(() => noteFrequency("H9")).toThrow("Bad note");
  });
});

describe("tracks", () => {
  it("has at least three named tracks of equal-length voices", () => {
    expect(TRACKS.length).toBeGreaterThanOrEqual(3);
    for (const track of TRACKS) {
      expect(track.title.length).toBeGreaterThan(0);
      const lengths = track.voices.map((voice) => voice.notes.length);
      expect(new Set(lengths).size).toBe(1);
    }
  });

  it("turns a track into quiet tones inside its own duration", () => {
    for (const track of TRACKS) {
      const tones = trackTones(track);
      expect(tones.length).toBeGreaterThan(0);
      const length = trackDuration(track);
      for (const tone of tones) {
        expect(tone.gain).toBeLessThanOrEqual(0.06);
        expect(tone.start).toBeGreaterThanOrEqual(0);
        expect(tone.start + tone.duration).toBeLessThanOrEqual(length + 1e-9);
      }
    }
  });

  it("skips rests and times steps from the tempo", () => {
    const track = {
      title: "t",
      bpm: 120,
      voices: [
        {
          type: "square" as const,
          gain: 0.05,
          notes: ["A4", null, "A5", null],
        },
      ],
    };
    const tones = trackTones(track);
    expect(tones).toHaveLength(2);
    expect(tones[1].start).toBeCloseTo(0.5, 5);
    expect(trackDuration(track)).toBeCloseTo(1, 5);
  });
});
