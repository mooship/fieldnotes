export type Tone = {
  frequency: number;
  start: number;
  duration: number;
  gain: number;
  type: "square" | "triangle" | "sine";
};

/**
Short, quiet codec-style blips. Each tone is a few tens of milliseconds, with
gain capped well below full scale, so nothing here can startle anyone.
*/
export const SOUNDS = {
  click: [
    { frequency: 880, start: 0, duration: 0.04, gain: 0.04, type: "square" },
  ],
  open: [
    { frequency: 660, start: 0, duration: 0.06, gain: 0.05, type: "square" },
    { frequency: 990, start: 0.07, duration: 0.08, gain: 0.05, type: "square" },
  ],
  close: [
    { frequency: 990, start: 0, duration: 0.06, gain: 0.05, type: "square" },
    { frequency: 495, start: 0.07, duration: 0.08, gain: 0.05, type: "square" },
  ],
  on: [
    { frequency: 1320, start: 0, duration: 0.1, gain: 0.06, type: "triangle" },
    {
      frequency: 1320,
      start: 0.16,
      duration: 0.1,
      gain: 0.06,
      type: "triangle",
    },
  ],
} as const satisfies Record<string, readonly Tone[]>;

export type SoundName = keyof typeof SOUNDS;

export interface GainLike {
  gain: {
    setValueAtTime(value: number, time: number): void;
    exponentialRampToValueAtTime(value: number, time: number): void;
  };
  connect(node: unknown): void;
}

interface OscillatorLike {
  type: string;
  frequency: { value: number };
  connect(node: unknown): void;
  start(time: number): void;
  stop(time: number): void;
}

/** The slice of AudioContext used here, so tests can pass a fake. */
export interface AudioContextLike {
  currentTime: number;
  destination: unknown;
  createGain(): GainLike;
  createOscillator(): OscillatorLike;
}

/** Sound is on unless the visitor has switched it off. */
export function parseSoundPreference(value: string | null): boolean {
  return value !== "off";
}

export function serialiseSoundPreference(enabled: boolean): string {
  return enabled ? "on" : "off";
}

export function scheduleTones(
  ctx: AudioContextLike,
  tones: readonly Tone[],
  startAt: number,
  destination: unknown
): void {
  for (const tone of tones) {
    const begin = startAt + tone.start;
    const end = begin + tone.duration;
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    oscillator.type = tone.type;
    oscillator.frequency.value = tone.frequency;
    envelope.gain.setValueAtTime(tone.gain, begin);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(envelope);
    envelope.connect(destination);
    oscillator.start(begin);
    oscillator.stop(end);
  }
}

export function playSound(ctx: AudioContextLike, name: SoundName): void {
  scheduleTones(ctx, SOUNDS[name], ctx.currentTime, ctx.destination);
}
