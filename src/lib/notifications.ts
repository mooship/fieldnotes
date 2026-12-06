export const SEEN_KEY = "timothybrits-seen-posts";

const MAX_POSTS = 5;

export interface NotificationPost {
  slug: string;
  title: string;
  date: string;
}

const isText = (value: unknown): value is string => typeof value === "string";

function isPost(value: unknown): value is NotificationPost {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { slug, title, date } = value as Record<string, unknown>;
  return isText(slug) && isText(title) && isText(date);
}

function parseJson(raw: string | null | undefined): unknown {
  try {
    return JSON.parse(raw ?? "");
  } catch {
    return undefined;
  }
}

/** The stored slugs, or null when nothing usable is there, which counts as a first visit. */
export function parseSeen(raw: string | null): string[] | null {
  const value = parseJson(raw);
  return Array.isArray(value) && value.every(isText) ? value : null;
}

/** The newest posts from the layout's data attribute, checked, at most five. */
export function parsePosts(raw: string | undefined): NotificationPost[] {
  const value = parseJson(raw);
  return Array.isArray(value) ? value.filter(isPost).slice(0, MAX_POSTS) : [];
}

/** Posts the visitor has not seen, or only the newest one before anything has been recorded. */
export function unseenPosts(
  posts: NotificationPost[],
  seen: string[] | null
): NotificationPost[] {
  if (seen === null) {
    return posts.slice(0, 1);
  }
  return posts.filter((post) => !seen.includes(post.slug));
}

/**
Adds slugs to the seen list. Slugs of posts that left the list are dropped so
the stored value cannot grow, and a first visit counts as having seen every
older post, so reading the newest one does not light up the rest.
*/
export function markSeen(
  seen: string[] | null,
  slugs: string[],
  posts: NotificationPost[]
): string[] {
  const current = posts.map((post) => post.slug);
  const merged = new Set([...(seen ?? current), ...slugs]);
  return current.filter((slug) => merged.has(slug));
}

/** The post slug when the path is a post page, so reading a post counts as seeing it. */
export function slugFromPath(pathname: string): string | undefined {
  return /^\/blog\/([^/]+)\/?$/.exec(pathname)?.[1];
}

export function serialiseSeen(seen: string[]): string {
  return JSON.stringify(seen);
}

export function badgeText(count: number): string {
  if (count === 0) {
    return "";
  }
  return `${count} ${count === 1 ? "update" : "updates"}`;
}
