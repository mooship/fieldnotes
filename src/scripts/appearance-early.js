/*
Runs as a blocking classic script in <head>, so the saved accent, text size and
motion are on <html> before first paint. It only sets data attributes; the
values live in tokens.css. The ids and keys below are checked against
src/lib/settings.ts in settings.test.ts. Storage can throw: then nothing is set.
*/
(() => {
  const root = document.documentElement;
  const read = (key, ids, fallback) => {
    const value = localStorage.getItem(key);
    return ids.includes(value) ? value : fallback;
  };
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
