/** Where the Terminal fetches post text from. It is a static file made at build time. */
export const TERMINAL_INDEX_PATH = "/terminal-index.json";

export interface IndexedPost {
  slug: string;
  title: string;
  date: string;
  tags: string[];
  text: string;
}

export interface TerminalIndex {
  posts: IndexedPost[];
}

interface SourcePost {
  slug: string;
  title: string;
  date: string;
  tags?: string[];
  body: string;
}

/** The index file's content. `toText` turns a Markdown body into plain text. */
export function buildTerminalIndex(
  posts: SourcePost[],
  toText: (body: string) => string
): TerminalIndex {
  return {
    posts: posts.map((post) => ({
      slug: post.slug,
      title: post.title,
      date: post.date,
      tags: post.tags ?? [],
      text: `${post.title}\n${post.date}\n\n${toText(post.body)}`,
    })),
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** Post text by slug, or nothing when the data is not an index. */
export function parseTerminalIndex(
  data: unknown
): Record<string, string> | undefined {
  if (!isRecord(data) || !Array.isArray(data.posts)) {
    return undefined;
  }
  const texts: Record<string, string> = {};
  for (const post of data.posts) {
    if (
      !isRecord(post) ||
      typeof post.slug !== "string" ||
      typeof post.text !== "string"
    ) {
      return undefined;
    }
    texts[post.slug] = post.text;
  }
  return texts;
}

export interface FetchedResponse {
  ok: boolean;
  json: () => Promise<unknown>;
}

export type Fetcher = (url: string) => Promise<FetchedResponse>;

/**
Loads the index the first time it is asked for. Callers that overlap share
one request, a success is kept, and a failure gives nothing and lets the next
call try again.
*/
export function createTextLoader(fetcher: Fetcher) {
  let texts: Record<string, string> | undefined;
  let pending: Promise<Record<string, string> | undefined> | undefined;
  const fetchOnce = async () => {
    try {
      const response = await fetcher(TERMINAL_INDEX_PATH);
      return response.ok
        ? parseTerminalIndex(await response.json())
        : undefined;
    } catch {
      return undefined;
    }
  };
  return async () => {
    if (texts) {
      return texts;
    }
    pending ??= fetchOnce();
    texts = await pending;
    pending = undefined;
    return texts;
  };
}
