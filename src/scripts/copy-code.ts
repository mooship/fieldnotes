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
  button.className = "copy-btn no-print";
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
  pre.append(button);
}
