import type { AudioContextLike } from "../lib/sound";

let context: AudioContextLike | undefined;

/** Created only after a click, because browsers refuse audio before that. */
export function audioContext(): AudioContextLike | undefined {
  if (!context) {
    const Context = globalThis.AudioContext;
    if (!Context) {
      return undefined;
    }
    context = new Context();
  }
  void (context as AudioContext).resume?.();
  return context;
}
