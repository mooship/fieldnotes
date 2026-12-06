/** Every icon `Icon.astro` can draw: the one list the apps catalogue and the component share. */
export const ICON_NAMES = [
  "close",
  "minimise",
  "maximise",
  "restore",
  "arrow-left",
  "arrow-right",
  "drop",
  "face",
  "document",
  "folder",
  "briefcase",
  "monitor",
  "books",
  "terminal",
  "gamepad",
  "music",
  "speaker",
  "speaker-off",
  "page",
  "power",
  "search",
  "rss",
] as const;

export type IconName = (typeof ICON_NAMES)[number];
