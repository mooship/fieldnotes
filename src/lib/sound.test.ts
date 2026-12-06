import { describe, expect, it } from "vitest";
import {
  type AudioContextLike,
  parseSoundPreference,
  playSound,
  SOUNDS,
  serialiseSoundPreference,
} from "./sound";

function fakeContext() {
  const log: string[] = [];
  const ctx: AudioContextLike = {
    currentTime: 10,
    destination: "out",
    createGain() {
      return {
        gain: {
          setValueAtTime: (v, t) => log.push(`gain ${v} @${t}`),
          exponentialRampToValueAtTime: (v, t) => log.push(`ramp ${v} @${t}`),
        },
        connect: (node) => log.push(`gain->${String(node)}`),
      };
    },
    createOscillator() {
      return {
        type: "sine",
        frequency: { value: 0 },
        connect: () => log.push("osc->gain"),
        start: (t) => log.push(`start @${t}`),
        stop: (t) => log.push(`stop @${t}`),
      };
    },
  };
  return { ctx, log };
}

describe("sound preference", () => {
  it("is off unless stored as on", () => {
    expect(parseSoundPreference(null)).toBe(false);
    expect(parseSoundPreference("off")).toBe(false);
    expect(parseSoundPreference("loud")).toBe(false);
    expect(parseSoundPreference("on")).toBe(true);
  });

  it("round-trips through its stored form", () => {
    expect(serialiseSoundPreference(true)).toBe("on");
    expect(serialiseSoundPreference(false)).toBe("off");
  });
});

describe("playSound", () => {
  it("schedules every tone of a sound relative to the context clock", () => {
    const { ctx, log } = fakeContext();
    playSound(ctx, "open");
    expect(log.filter((line) => line.startsWith("start")).length).toBe(
      SOUNDS.open.length
    );
    expect(log).toContain("start @10");
    expect(log).toContain("gain->out");
  });

  it("offsets a later tone by its start time and ends it after its duration", () => {
    const { ctx, log } = fakeContext();
    playSound(ctx, "on");
    const [, second] = SOUNDS.on;
    expect(log).toContain(`start @${10 + second.start}`);
    expect(log).toContain(`stop @${10 + second.start + second.duration}`);
  });

  it("gives Dig Site a tick, a rising win motif and a falling loss motif", () => {
    expect(SOUNDS.dig).toHaveLength(1);
    expect(SOUNDS.dig[0].duration).toBeLessThanOrEqual(0.06);
    const pitches = (tones: readonly { frequency: number }[]) =>
      tones.map((tone) => tone.frequency);
    expect(pitches(SOUNDS.win)).toEqual(
      [...pitches(SOUNDS.win)].sort((a, b) => a - b)
    );
    expect(pitches(SOUNDS.lose)).toEqual(
      [...pitches(SOUNDS.lose)].sort((a, b) => b - a)
    );
  });

  it("keeps every sound quiet and short", () => {
    for (const tones of Object.values(SOUNDS)) {
      for (const tone of tones) {
        expect(tone.gain).toBeLessThanOrEqual(0.08);
        expect(tone.start + tone.duration).toBeLessThanOrEqual(0.5);
      }
    }
  });
});
