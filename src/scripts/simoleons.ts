import { countUp, formatSimoleons } from "../lib/easter-eggs";

const KEY = "simoleons";
let badge: HTMLElement | undefined;
let timer: number | undefined;

function balance(): number {
  return Number(sessionStorage.getItem(KEY) ?? "0") || 0;
}

/** Adds to the visitor's Simoleon balance for this visit and shows it counting up. */
export function addSimoleons(amount: number, still: boolean): void {
  const from = balance();
  const to = from + amount;
  sessionStorage.setItem(KEY, String(to));
  if (!badge) {
    badge = document.createElement("p");
    badge.className = "simoleons no-print";
    badge.dataset.simoleons = "";
    const diamond = document.createElement("span");
    diamond.className = "simoleon-mark";
    diamond.setAttribute("aria-hidden", "true");
    const value = document.createElement("span");
    value.className = "simoleon-value";
    badge.append(diamond, value);
    document.body.append(badge);
  }
  const value = badge.querySelector<HTMLElement>(".simoleon-value");
  if (!value) return;
  badge.setAttribute("aria-label", `Balance ${formatSimoleons(to)}`);
  badge.classList.add("shown");
  const began = performance.now();
  const tick = (now: number) => {
    const t = still ? 1 : (now - began) / 900;
    value.textContent = formatSimoleons(countUp(from, to, t));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  clearTimeout(timer);
  timer = window.setTimeout(() => badge?.classList.remove("shown"), 6000);
}
