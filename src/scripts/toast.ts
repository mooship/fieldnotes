let region: HTMLElement | undefined;
let timer: number | undefined;

/**
Shows a short note in the corner and reads it out politely to screen readers.
One note at a time: a new one replaces the last.
*/
export function say(text: string, label?: string): void {
  if (!region) {
    region = document.createElement("div");
    region.className = "egg-toast no-print";
    region.setAttribute("role", "status");
    document.body.append(region);
  }
  region.replaceChildren();
  if (label) {
    const tag = document.createElement("span");
    tag.className = "meta-label";
    tag.textContent = label;
    region.append(tag);
  }
  const line = document.createElement("span");
  line.textContent = text;
  region.append(line);
  region.classList.add("shown");
  clearTimeout(timer);
  timer = window.setTimeout(() => region?.classList.remove("shown"), 5000);
}
