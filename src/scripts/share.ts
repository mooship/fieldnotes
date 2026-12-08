const SHARE_RESET_DELAY_MS = 2000;
const resetTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

function announce(message: string) {
  const status = document.querySelector("#action-status");
  if (status) status.textContent = message;
}

function flashButtonText(
  button: HTMLElement,
  message: string,
  original: string
) {
  clearTimeout(resetTimers.get(button));
  button.textContent = message;
  announce(message);
  resetTimers.set(
    button,
    setTimeout(() => {
      button.textContent = original;
    }, SHARE_RESET_DELAY_MS)
  );
}

/**
Wires the share button. Prefers the native share sheet on coarse
(touch) pointers when the payload is shareable; otherwise, and as the
fallback if the user cancels or the share sheet errors, copies the URL
to the clipboard.
*/
function initShareButton() {
  const button = document.querySelector<HTMLButtonElement>(".share-btn");
  if (!button) return;

  if (!("share" in navigator) && !("clipboard" in navigator)) {
    button.hidden = true;
    return;
  }

  const shareData = {
    title: button.dataset.title ?? document.title,
    url: location.href,
  };

  button.addEventListener("click", async () => {
    if (
      matchMedia("(pointer: coarse)").matches &&
      navigator.canShare?.(shareData)
    ) {
      try {
        await navigator.share(shareData);
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError")
          return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareData.url);
      flashButtonText(button, "Copied!", "Share");
    } catch {
      flashButtonText(button, "Failed", "Share");
    }
  });
}

initShareButton();
