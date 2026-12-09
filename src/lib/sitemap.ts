const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/;
const POST_PATH = /\/blog\/([^/]+)$/;

const findDate = (block: string, key: string) =>
  new RegExp(`^${key}:\\s*["']?(\\d{4}-\\d{2}-\\d{2})["']?\\s*$`, "m").exec(
    block
  )?.[1];

/**
Reads a post's last-modified date from its markdown frontmatter:
`updatedDate` if present, otherwise `pubDate`. Returns an ISO string, or
`undefined` when the frontmatter has neither.
*/
export function postLastmod(source: string): string | undefined {
  const block = FRONTMATTER.exec(source)?.[1];
  if (!block) return undefined;
  const date = findDate(block, "updatedDate") ?? findDate(block, "pubDate");
  return date ? new Date(date).toISOString() : undefined;
}

/**
Sitemap `serialize` step: adds `lastmod` to a post's entry when its slug
is in `lastmods`, and returns every other entry untouched.
*/
export function withLastmod<T extends { url: string }>(
  item: T,
  lastmods: ReadonlyMap<string, string>
): T {
  const slug = POST_PATH.exec(item.url)?.[1];
  const lastmod = slug ? lastmods.get(slug) : undefined;
  return lastmod ? { ...item, lastmod } : item;
}
