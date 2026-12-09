import { describe, expect, it } from "vitest";
import { postLastmod, withLastmod } from "./sitemap";

describe("postLastmod", () => {
  it("prefers updatedDate over pubDate", () => {
    const source =
      "---\ntitle: A\npubDate: 2026-01-02\nupdatedDate: 2026-03-04\n---\nbody";
    expect(postLastmod(source)).toBe("2026-03-04T00:00:00.000Z");
  });

  it("falls back to pubDate", () => {
    expect(postLastmod("---\npubDate: 2026-01-02\n---\n")).toBe(
      "2026-01-02T00:00:00.000Z"
    );
  });

  it("accepts quoted dates", () => {
    expect(postLastmod('---\npubDate: "2026-01-02"\n---\n')).toBe(
      "2026-01-02T00:00:00.000Z"
    );
  });

  it("ignores date-like lines in the body", () => {
    expect(postLastmod("---\ntitle: A\n---\npubDate: 2026-01-02")).toBe(
      undefined
    );
  });

  it("returns undefined without a usable date", () => {
    expect(postLastmod("no frontmatter")).toBe(undefined);
    expect(postLastmod("---\npubDate: soon\n---\n")).toBe(undefined);
  });
});

describe("withLastmod", () => {
  const lastmods = new Map([["my-post", "2026-01-02T00:00:00.000Z"]]);

  it("adds lastmod to a post url", () => {
    const item = { url: "https://example.com/blog/my-post" };
    expect(withLastmod(item, lastmods)).toEqual({
      url: "https://example.com/blog/my-post",
      lastmod: "2026-01-02T00:00:00.000Z",
    });
  });

  it("leaves other urls alone", () => {
    const item = { url: "https://example.com/blog/tags/gis" };
    expect(withLastmod(item, lastmods)).toBe(item);
    const unknown = { url: "https://example.com/blog/other" };
    expect(withLastmod(unknown, lastmods)).toBe(unknown);
  });
});
