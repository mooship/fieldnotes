/*
Runs as a blocking classic script in <head>, so the saved accent, text size and
motion, and the view (plain or desktop), are on <html> before first paint. The
view matters most: without it the page paints plain and then jumps to the
desktop layout. The view rule is src/lib/view.ts, repeated here in plain
JavaScript, and view.test.ts runs both over the same inputs. The accent, text
size and motion values live in tokens.css, and their ids and keys are checked
against src/lib/settings.ts in settings.test.ts. When storage throws, the view
still follows the query and the other settings are left alone.
*/
(() => {
  const root = document.documentElement;
  const read = (key, ids, fallback) => {
    const value = localStorage.getItem(key);
    return ids.includes(value) ? value : fallback;
  };
  const stored = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const requested = new URLSearchParams(location.search).get("view");
  root.dataset.view =
    (requested ?? stored("timothybrits-view")) === "plain"
      ? "plain"
      : "desktop";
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
