import "./search-a11y";

/**
Pagefind's search box is heavy, so /blog loads it only when a visitor reaches
for search: on the first focus of a stand-in box, or a press on it. Whatever
was typed while it loaded is carried over and searched. Pagefind writes its
component and styles next to its index at build time, which is where they
come from here.
*/
const BUNDLE = "/pagefind/";

const wrapper = document.querySelector<HTMLElement>("[data-search]");
const stand = wrapper?.querySelector<HTMLElement>("[data-search-stand]");
const start = stand?.querySelector<HTMLInputElement>("input");

function load(element: HTMLLinkElement | HTMLScriptElement): Promise<void> {
  return new Promise((resolve, reject) => {
    element.addEventListener("load", () => resolve(), { once: true });
    element.addEventListener("error", reject, { once: true });
    document.head.append(element);
  });
}

function inputOf(box: HTMLElement): Promise<HTMLInputElement> {
  return new Promise((resolve) => {
    const found = () => box.querySelector<HTMLInputElement>("input");
    const now = found();
    if (now) {
      resolve(now);
      return;
    }
    const observer = new MutationObserver(() => {
      const input = found();
      if (!input) return;
      observer.disconnect();
      resolve(input);
    });
    observer.observe(box, { childList: true, subtree: true });
  });
}

async function swapIn(
  host: HTMLElement,
  placeholder: HTMLElement,
  field: HTMLInputElement
) {
  const styles = document.createElement("link");
  styles.rel = "stylesheet";
  styles.href = `${BUNDLE}pagefind-component-ui.css`;
  const script = document.createElement("script");
  script.src = `${BUNDLE}pagefind-component-ui.js`;
  await Promise.all([load(styles), load(script)]);
  await customElements.whenDefined("pagefind-searchbox");

  const config = document.createElement("pagefind-config");
  config.setAttribute("bundle-path", BUNDLE);
  const box = document.createElement("pagefind-searchbox");
  box.className = "pagefind-ui";
  box.setAttribute("hide-shortcut", "true");
  box.setAttribute("placeholder", field.placeholder);
  // Kept out of the layout until its input exists, then swapped in one step.
  box.style.display = "none";
  host.prepend(config, box);
  const input = await inputOf(box);

  const focused = document.activeElement === field;
  input.value = field.value;
  box.style.removeProperty("display");
  placeholder.remove();
  if (focused) input.focus();
  if (input.value) input.dispatchEvent(new Event("input", { bubbles: true }));
}

if (wrapper && stand && start) {
  stand.hidden = false;
  let opened = false;
  const open = () => {
    if (opened) return;
    opened = true;
    swapIn(wrapper, stand, start).catch(() => {
      // Offline or blocked: the stand-in stays, and the posts are listed below.
    });
  };
  start.addEventListener("focus", open, { once: true });
  start.addEventListener("pointerdown", open, { once: true });
}
