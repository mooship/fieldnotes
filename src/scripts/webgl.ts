/**
True when the browser knows WebGL 2 at all, which is enough to offer a 3D
button. Whether it can really draw is only asked when the button is pressed,
so an ordinary visit never opens a graphics context.
*/
export function webglListed(): boolean {
  return "WebGL2RenderingContext" in window;
}

/** Opens a real WebGL 2 context to see whether one is available, then lets it go. */
function webglWorks(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

export interface WebglToggle {
  button: HTMLButtonElement;
  /** The button's words while nothing is drawn, while loading, and while drawing. */
  idle: string;
  starting: string;
  running: string;
  /** Draws the 3D view and returns the function that removes it. */
  start(): Promise<() => void>;
  /** Where focus goes if the view cannot be drawn and the button goes away. */
  fallback: HTMLElement;
  /** What the status region says then. */
  failure: string;
}

/**
Turns a 3D view on and off from one button. A flag, not `disabled`, guards the
loading step, because a disabled button throws keyboard focus to the page. If
the view cannot be drawn, focus moves to `fallback` before the button hides,
and the footer's status region says why.
*/
export function bindWebglToggle(options: WebglToggle): void {
  const { button, idle, starting, running, start, fallback, failure } = options;
  if (!webglListed()) return;
  button.hidden = false;
  let stop: (() => void) | undefined;
  let loading = false;

  const giveUp = () => {
    if (document.activeElement === button) {
      if (!fallback.hasAttribute("tabindex")) fallback.tabIndex = -1;
      fallback.focus();
    }
    button.textContent = idle;
    button.hidden = true;
    const status = document.querySelector("[data-copy-status]");
    if (status) status.textContent = failure;
  };

  button.addEventListener("click", async () => {
    if (loading) return;
    if (stop) {
      stop();
      stop = undefined;
      button.textContent = idle;
      return;
    }
    if (!webglWorks()) {
      giveUp();
      return;
    }
    loading = true;
    button.textContent = starting;
    try {
      stop = await start();
      button.textContent = running;
    } catch {
      giveUp();
    } finally {
      loading = false;
    }
  });
}
