/*
Runs as a blocking classic script in <head>, so the saved accent, text size and
motion are on <html> before first paint, and the view (plain or desktop) as
src/scripts/desktop.ts will settle it, so the page does not reflow from the
plain layout to the desktop one after first paint. It only sets data
attributes; the values live in tokens.css. The ids and keys below are checked against
src/lib/settings.ts in settings.test.ts. Storage can throw: then nothing is set.
*/
(() => {
  const root = document.documentElement;
  const read = (key, ids, fallback) => {
    const value = localStorage.getItem(key);
    return ids.includes(value) ? value : fallback;
  };
  try {
    const requested = new URLSearchParams(location.search).get("view");
    root.dataset.view =
      (requested ?? localStorage.getItem("timothybrits-view")) === "plain"
        ? "plain"
        : "desktop";
  } catch {
    root.dataset.view =
      new URLSearchParams(location.search).get("view") === "plain"
        ? "plain"
        : "desktop";
  }
  try {
    root.dataset.accent = read(
      "timothybrits-accent",
      ["fern", "rain", "clay", "heather", "rowan"],
      "fern"
    );
    root.dataset.textSize = read(
      "timothybrits-text-size",
      ["default", "large", "larger"],
      "default"
    );
    root.dataset.motion = read(
      "timothybrits-motion",
      ["system", "reduce"],
      "system"
    );
  } catch {
    return;
  }
})();
