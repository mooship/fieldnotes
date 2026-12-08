const RESET_DELAY_MS = 2000;

function flash(button: HTMLElement, message: string) {
  button.textContent = message;
  const status = document.querySelector("[data-copy-status]");
  if (status) status.textContent = message;
  setTimeout(() => {
    button.textContent = "Copy";
  }, RESET_DELAY_MS);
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
  if (language) {
    const label = document.createElement("span");
    label.className = "code-lang";
    label.textContent = language;
    bar.append(label);
  }
  bar.append(button);
  pre.replaceWith(block);
  block.append(bar, pre);
}
