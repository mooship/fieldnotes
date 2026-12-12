let note: HTMLElement | undefined;
let timer: number | undefined;

function hide(): void {
  note?.classList.remove("shown");
}

/**
Shows a short note in the corner. The note itself is hidden from assistive
technology; when `announce` is true its words go to the footer's status region,
which is in the page from the start, so screen readers read them reliably.
One note at a time: a new one replaces the last, and Escape or moving focus
dismisses it so it never covers what the visitor is using.
*/
export function say(text: string, label?: string, announce = true): void {
  if (!note) {
    note = document.createElement("div");
    note.className = "egg-toast no-print";
    note.setAttribute("aria-hidden", "true");
    document.body.append(note);
    document.addEventListener("focusin", hide);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") hide();
    });
  }
  note.replaceChildren();
  if (label) {
    const tag = document.createElement("span");
    tag.className = "meta-label";
    tag.textContent = label;
    note.append(tag);
  }
  const line = document.createElement("span");
  line.textContent = text;
  note.append(line);
  note.classList.add("shown");
  clearTimeout(timer);
  timer = window.setTimeout(hide, 5000);
  if (announce) {
    const status = document.querySelector("[data-copy-status]");
    if (status) status.textContent = label ? `${label}: ${text}` : text;
  }
}
