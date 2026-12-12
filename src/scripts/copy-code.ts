const RESET_DELAY_MS = 2000;

const copyResetTimers = new WeakMap<
  HTMLElement,
  ReturnType<typeof setTimeout>
>();

function flash(button: HTMLElement, message: string) {
  clearTimeout(copyResetTimers.get(button));
  button.textContent = message;
  const status = document.querySelector("[data-copy-status]");
  if (status) status.textContent = message;
  copyResetTimers.set(
    button,
    setTimeout(() => {
      button.textContent = "Copy";
    }, RESET_DELAY_MS)
  );
}

/**
Marks the edges a block can still scroll towards, so a fade can hint that
there is more code. It sits on an overlay, not a mask on the block, which would
clip the keyboard focus ring.
*/
function watchOverflow(pre: HTMLElement, scroller: HTMLElement) {
  const update = () => {
    const room = pre.scrollWidth - pre.clientWidth;
    scroller.toggleAttribute("data-more-start", pre.scrollLeft > 1);
    scroller.toggleAttribute("data-more-end", pre.scrollLeft < room - 1);
  };
  pre.addEventListener("scroll", update, { passive: true });
  new ResizeObserver(update).observe(pre);
  update();
}

for (const pre of document.querySelectorAll<HTMLElement>(".page pre")) {
  const code = pre.querySelector("code");
  if (!code) continue;
  const button = document.createElement("button");
  button.className = "copy-btn";
  button.type = "button";
  button.setAttribute("aria-label", "Copy code");
  button.textContent = "Copy";
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code.textContent ?? "");
      flash(button, "Copied!");
    } catch {
      flash(button, "Failed");
    }
  });
  const block = document.createElement("div");
  block.className = "code-block";
  const bar = document.createElement("div");
  bar.className = "code-bar no-print";
  const language = pre.dataset.language;
  if (language && language !== "text" && language !== "plaintext") {
    const label = document.createElement("span");
    label.className = "code-lang";
    label.textContent = language;
    bar.append(label);
  }
  bar.append(button);
  const scroller = document.createElement("div");
  scroller.className = "code-scroll";
  pre.replaceWith(block);
  scroller.append(pre);
  block.append(bar, scroller);
  watchOverflow(pre, scroller);
}
