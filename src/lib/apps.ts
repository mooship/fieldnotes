import type { IconName } from "./icons";

export type AppCategory =
  | "pages"
  | "writing"
  | "games"
  | "media"
  | "system"
  | "feeds";

/**
One thing the menu, the desktop icons and the window list can open. A page
has an `href`; a home-page window also has a `window` id, opened in place when
that window is on the current page. A program has neither: it is a window
that only works with JavaScript, and `programWindow` names it.
*/
export interface AppEntry {
  id: string;
  name: string;
  blurb: string;
  category: AppCategory;
  icon: IconName;
  href?: string;
  window?: string;
  programWindow?: string;
  desktop?: boolean;
}

export const CATEGORIES: readonly {
  id: AppCategory | "all";
  name: string;
}[] = [
  { id: "all", name: "All applications" },
  { id: "pages", name: "Pages" },
  { id: "writing", name: "Writing" },
  { id: "games", name: "Games" },
  { id: "media", name: "Sound and video" },
  { id: "feeds", name: "Feeds" },
  { id: "system", name: "System" },
];

export const APPS: readonly AppEntry[] = [
  {
    id: "hello",
    name: "Hello",
    blurb: "Who I am",
    category: "pages",
    icon: "face",
    href: "/",
    window: "welcome",
    desktop: true,
  },
  {
    id: "projects",
    name: "Projects",
    blurb: "Open source software I build",
    category: "pages",
    icon: "folder",
    href: "/",
    window: "projects",
    desktop: true,
  },
  {
    id: "personal",
    name: "Personal",
    blurb: "Away from the keyboard",
    category: "pages",
    icon: "document",
    href: "/",
    window: "personal",
    desktop: true,
  },
  {
    id: "malak",
    name: "Malak",
    blurb: "Help Malak continue her studies",
    category: "pages",
    icon: "heart",
    href: "/",
    window: "malak",
    desktop: true,
  },
  {
    id: "now",
    name: "Now",
    blurb: "What I am up to",
    category: "pages",
    icon: "document",
    href: "/now",
    desktop: true,
  },
  {
    id: "work",
    name: "Work",
    blurb: "The condensed CV",
    category: "pages",
    icon: "briefcase",
    href: "/work",
    desktop: true,
  },
  {
    id: "uses",
    name: "Uses",
    blurb: "Kit and tools",
    category: "pages",
    icon: "monitor",
    href: "/uses",
    desktop: true,
  },
  {
    id: "writing",
    name: "Writing",
    blurb: "The blog, still here, with search",
    category: "writing",
    icon: "document",
    href: "/blog",
    desktop: true,
  },
  {
    id: "terminal",
    name: "Terminal",
    blurb: "Type commands to find your way round",
    category: "system",
    icon: "terminal",
    programWindow: "terminal",
    desktop: true,
  },
  {
    id: "files",
    name: "Files",
    blurb: "Browse the site like a folder",
    category: "system",
    icon: "folder",
    programWindow: "files",
    desktop: true,
  },
  {
    id: "invaders",
    name: "Invaders",
    blurb: "A short game for a tea break",
    category: "games",
    icon: "gamepad",
    programWindow: "invaders",
    desktop: true,
  },
  {
    id: "music",
    name: "Music",
    blurb: "Quiet synth loops, off until you ask",
    category: "media",
    icon: "music",
    programWindow: "music",
    desktop: true,
  },
  {
    id: "settings",
    name: "Settings",
    blurb: "Accent colour, text size, motion and sound",
    category: "system",
    icon: "settings",
    programWindow: "settings",
    desktop: true,
  },
  {
    id: "monitor",
    name: "System Monitor",
    blurb: "Facts about this page and this build",
    category: "system",
    icon: "gauge",
    programWindow: "monitor",
  },
  {
    id: "about",
    name: "About Petrichor",
    blurb: "Version, build and what it runs on",
    category: "system",
    icon: "drop",
    programWindow: "about",
  },
  {
    id: "colophon",
    name: "Colophon",
    blurb: "How this site is made",
    category: "system",
    icon: "books",
    href: "/colophon",
    desktop: true,
  },
  {
    id: "rss",
    name: "RSS",
    blurb: "Subscribe in a feed reader",
    category: "feeds",
    icon: "rss",
    href: "/rss.xml",
    desktop: true,
  },
  {
    id: "atom",
    name: "Atom",
    blurb: "The same posts as an Atom feed",
    category: "feeds",
    icon: "rss",
    href: "/atom.xml",
    desktop: true,
  },
  {
    id: "json-feed",
    name: "JSON feed",
    blurb: "The same posts as a JSON feed",
    category: "feeds",
    icon: "rss",
    href: "/feed.json",
    desktop: true,
  },
];

/**
How many distinct pages (feeds are files, not pages) and programs the
catalogue lists. The About and System Monitor windows share it.
*/
export function countApps(apps: readonly AppEntry[]): {
  pages: number;
  programs: number;
} {
  const addresses = new Set(
    apps.flatMap((app) =>
      app.href && app.category !== "feeds" ? [app.href] : []
    )
  );
  return {
    pages: addresses.size,
    programs: apps.filter((app) => app.programWindow).length,
  };
}

/**
Apps whose name or blurb contains every word of the query, case ignored,
limited to one category unless it is "all". An empty query matches everything.
*/
export function filterApps(
  apps: readonly AppEntry[],
  query: string,
  category: AppCategory | "all" = "all"
): AppEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return apps.filter((app) => {
    if (category !== "all" && app.category !== category) {
      return false;
    }
    const haystack = `${app.name} ${app.blurb}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}
