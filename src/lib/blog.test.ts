import { describe, expect, it, vi } from "vitest";
import {
  computeReadingTime,
  formatDate,
  formatMonthYear,
  getAdjacentPosts,
  getAllTags,
  getBlogPosts,
  getFeaturedPosts,
  getPostSlug,
  getPostsByTag,
  getSiteUrl,
  getTagPages,
  getTagSlug,
  getTocHeadings,
  getUnfeaturedPosts,
  renderMarkdownToHtml,
} from "./blog";

const mockGetCollection = vi.hoisted(() => vi.fn());

vi.mock("astro:content", () => ({
  getCollection: mockGetCollection,
}));

function parseHtml(html: string) {
  return new DOMParser().parseFromString(html, "text/html");
}

describe("getPostSlug", () => {
  it("removes .md extension", () => {
    expect(getPostSlug("hello-world.md")).toBe("hello-world");
  });

  it("leaves a slug without an extension unchanged", () => {
    expect(getPostSlug("no-extension")).toBe("no-extension");
  });
});

describe("getSiteUrl", () => {
  it("strips trailing slash", () => {
    expect(getSiteUrl(new URL("https://example.com/"))).toBe(
      "https://example.com"
    );
  });

  it("leaves a url without a trailing slash unchanged", () => {
    expect(getSiteUrl(new URL("https://example.com"))).toBe(
      "https://example.com"
    );
  });

  it("strips trailing slash from a path url", () => {
    expect(getSiteUrl(new URL("https://example.com/path/"))).toBe(
      "https://example.com/path"
    );
  });

  it("throws when site is undefined", () => {
    expect(() => getSiteUrl()).toThrow("site must be set in astro.config.mjs");
  });
});

describe("renderMarkdownToHtml", () => {
  it("wraps plain text in a paragraph", async () => {
    const document = parseHtml(await renderMarkdownToHtml("Hello."));
    expect(document.querySelector("p")?.textContent).toBe("Hello.");
  });

  it("converts bold markdown to a strong element", async () => {
    const document = parseHtml(await renderMarkdownToHtml("**bold**"));
    expect(document.querySelector("strong")?.textContent).toBe("bold");
  });

  it("converts straight double quotes to smart quotes", async () => {
    const document = parseHtml(await renderMarkdownToHtml('"hello"'));
    expect(document.querySelector("p")?.textContent).toBe("“hello”");
  });

  it("returns empty string for empty input", async () => {
    expect(await renderMarkdownToHtml("")).toBe("");
  });

  it("returns empty string for undefined input", async () => {
    expect(await renderMarkdownToHtml()).toBe("");
  });
});

describe("getAdjacentPosts", () => {
  const posts = [
    { id: "newest.md", data: { title: "Newest Post" } },
    { id: "middle.md", data: { title: "Middle Post" } },
    { id: "oldest.md", data: { title: "Oldest Post" } },
  ];

  it("returns both prev and next for a middle post", () => {
    const result = getAdjacentPosts(posts, "middle");
    expect(result.prev).toEqual({ slug: "oldest", title: "Oldest Post" });
    expect(result.next).toEqual({ slug: "newest", title: "Newest Post" });
  });

  it("returns no next for the newest post", () => {
    const result = getAdjacentPosts(posts, "newest");
    expect(result.next).toBeUndefined();
    expect(result.prev).toEqual({ slug: "middle", title: "Middle Post" });
  });

  it("returns no prev for the oldest post", () => {
    const result = getAdjacentPosts(posts, "oldest");
    expect(result.prev).toBeUndefined();
    expect(result.next).toEqual({ slug: "middle", title: "Middle Post" });
  });

  it("returns both undefined for an unknown slug", () => {
    const result = getAdjacentPosts(posts, "unknown");
    expect(result.prev).toBeUndefined();
    expect(result.next).toBeUndefined();
  });
});

describe("getTocHeadings", () => {
  it("returns an empty array below the minimum heading count", () => {
    const headings = [{ depth: 2 }, { depth: 2 }];
    expect(getTocHeadings(headings)).toEqual([]);
  });

  it("returns h2/h3 headings at or above the minimum count", () => {
    const headings = [{ depth: 2 }, { depth: 3 }, { depth: 2 }];
    expect(getTocHeadings(headings)).toEqual(headings);
  });

  it("excludes headings deeper than h3", () => {
    const headings = [{ depth: 2 }, { depth: 3 }, { depth: 2 }, { depth: 4 }];
    expect(getTocHeadings(headings)).toEqual([
      { depth: 2 },
      { depth: 3 },
      { depth: 2 },
    ]);
  });

  it("returns an empty array once deep headings drop the count below the minimum", () => {
    const headings = [{ depth: 2 }, { depth: 4 }, { depth: 2 }];
    expect(getTocHeadings(headings)).toEqual([]);
  });
});

type Post = { id: string; data: { draft: boolean; pubDate: Date } };

function setupPosts(posts: Post[]) {
  mockGetCollection.mockImplementation(
    async (_collection: unknown, isMatching?: (post: Post) => boolean) =>
      isMatching ? posts.filter((post) => isMatching(post)) : posts
  );
}

describe("getBlogPosts", () => {
  it("filters out draft posts", async () => {
    setupPosts([
      {
        id: "published.md",
        data: { draft: false, pubDate: new Date("2024-01-01") },
      },
      {
        id: "draft.md",
        data: { draft: true, pubDate: new Date("2024-02-01") },
      },
    ]);

    const posts = await getBlogPosts();
    expect(posts).toHaveLength(1);
    expect(posts[0].id).toBe("published.md");
  });

  it("sorts posts by pubDate descending", async () => {
    setupPosts([
      {
        id: "older.md",
        data: { draft: false, pubDate: new Date("2024-01-01") },
      },
      {
        id: "newer.md",
        data: { draft: false, pubDate: new Date("2024-06-01") },
      },
      {
        id: "middle.md",
        data: { draft: false, pubDate: new Date("2024-03-01") },
      },
    ]);

    const posts = await getBlogPosts();
    expect(posts.map((p) => p.id)).toEqual([
      "newer.md",
      "middle.md",
      "older.md",
    ]);
  });
});

describe("getFeaturedPosts", () => {
  it("keeps only featured posts, preserving the given order", () => {
    const posts = [
      { id: "a.md", data: { featured: true } },
      { id: "b.md", data: { featured: false } },
      { id: "c.md", data: { featured: true } },
    ];
    expect(getFeaturedPosts(posts).map((p) => p.id)).toEqual(["a.md", "c.md"]);
  });

  it("returns an empty list when nothing is featured", () => {
    expect(
      getFeaturedPosts([{ id: "a.md", data: { featured: false } }])
    ).toEqual([]);
  });
});

describe("getUnfeaturedPosts", () => {
  it("keeps only posts that are not featured, preserving the given order", () => {
    const posts = [
      { id: "a.md", data: { featured: true } },
      { id: "b.md", data: { featured: false } },
      { id: "c.md", data: { featured: false } },
    ];
    expect(getUnfeaturedPosts(posts).map((p) => p.id)).toEqual([
      "b.md",
      "c.md",
    ]);
  });
});

describe("getTagSlug", () => {
  it("lowercases the tag", () => {
    expect(getTagSlug("Gaming")).toBe("gaming");
  });

  it("replaces spaces with hyphens", () => {
    expect(getTagSlug("web dev")).toBe("web-dev");
  });

  it("collapses non-alphanumeric runs into a single hyphen", () => {
    expect(getTagSlug("C++ & Rust")).toBe("c-rust");
  });

  it("trims leading and trailing hyphens", () => {
    expect(getTagSlug(" ai! ")).toBe("ai");
  });
});

describe("getAllTags", () => {
  const posts = [
    { data: { tags: ["gaming", "AI"] } },
    { data: { tags: ["ai"] } },
    { data: { tags: [] } },
  ];

  it("returns distinct tags sorted alphabetically", () => {
    expect(getAllTags(posts).map((t) => t.tag)).toEqual(["AI", "gaming"]);
  });

  it("counts posts sharing a tag that slugifies the same way", () => {
    const tags = getAllTags(posts);
    expect(tags.find((t) => t.slug === "ai")?.count).toBe(2);
    expect(tags.find((t) => t.slug === "gaming")?.count).toBe(1);
  });

  it("returns an empty array when no posts have tags", () => {
    expect(getAllTags([{ data: { tags: [] } }])).toEqual([]);
  });
});

describe("getTagPages", () => {
  it("keeps only tags that two or more posts share", () => {
    const posts = [
      { data: { tags: ["gaming", "AI"] } },
      { data: { tags: ["ai", "space"] } },
      { data: { tags: ["Gaming"] } },
    ];
    expect(getTagPages(posts)).toEqual([
      { tag: "AI", slug: "ai", count: 2 },
      { tag: "gaming", slug: "gaming", count: 2 },
    ]);
  });

  it("returns nothing when every tag has one post", () => {
    expect(getTagPages([{ data: { tags: ["solo"] } }])).toEqual([]);
  });
});

describe("getPostsByTag", () => {
  const posts = [
    { id: "a.md", data: { tags: ["Gaming"] } },
    { id: "b.md", data: { tags: ["ai"] } },
    { id: "c.md", data: { tags: ["gaming", "ai"] } },
  ];

  it("matches posts whose tag slugifies to the given slug", () => {
    expect(getPostsByTag(posts, "gaming").map((p) => p.id)).toEqual([
      "a.md",
      "c.md",
    ]);
  });

  it("returns an empty array for an unknown tag slug", () => {
    expect(getPostsByTag(posts, "unknown")).toEqual([]);
  });
});

describe("formatDate", () => {
  it("formats a known date in en-ZA locale", () => {
    expect(formatDate(new Date("2024-03-15"))).toBe("15 March 2024");
  });

  it("formats the first day of a month correctly", () => {
    expect(formatDate(new Date("2024-01-01"))).toBe("1 January 2024");
  });

  it("formats a leap-year date correctly", () => {
    expect(formatDate(new Date("2024-02-29"))).toBe("29 February 2024");
  });
});

describe("formatMonthYear", () => {
  it("formats a known date in en-ZA locale", () => {
    expect(formatMonthYear(new Date("2024-03-15"))).toBe("March 2024");
  });

  it("omits the day even for the first of the month", () => {
    expect(formatMonthYear(new Date("2024-01-01"))).toBe("January 2024");
  });
});

describe("computeReadingTime", () => {
  it("returns a non-empty string for a short body", () => {
    expect(computeReadingTime("Hello world")).toMatch(/\d+ min read/);
  });

  it("returns a non-empty string for a long body", () => {
    const long = "word ".repeat(500);
    expect(computeReadingTime(long)).toMatch(/\d+ min read/);
  });

  it("handles undefined input without throwing", () => {
    expect(() => computeReadingTime()).not.toThrow();
    expect(computeReadingTime()).toMatch(/\d+ min read/);
  });

  it("ignores markdown syntax when counting words", () => {
    const plain = "word ".repeat(40).trim();
    const decorated = "[word](https://example.com) ".repeat(40).trim();
    expect(computeReadingTime(decorated)).toBe(computeReadingTime(plain));
  });
});
