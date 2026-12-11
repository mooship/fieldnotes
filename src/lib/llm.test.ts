import { describe, expect, it } from "vitest";
import {
  AI_USER_AGENTS,
  buildRobotsTxt,
  type MarkdownPost,
  postsToFullText,
  postToMarkdown,
} from "./llm";

const SITE = "https://example.com";

const post = (
  overrides: Partial<MarkdownPost["data"]> = {},
  body = "Hi."
): MarkdownPost => ({
  id: "a-post.md",
  body,
  data: {
    title: "A post",
    description: "About a post.",
    pubDate: new Date("2024-06-01"),
    tags: [],
    ...overrides,
  },
});

describe("postToMarkdown", () => {
  it("writes the title, description, details and body", () => {
    const text = postToMarkdown(
      post({ updatedDate: new Date("2024-07-02"), tags: ["maps", "web"] }),
      SITE
    );
    expect(text).toBe(
      [
        "# A post",
        "",
        "> About a post.",
        "",
        "- URL: https://example.com/blog/a-post",
        "- Published: 2024-06-01",
        "- Updated: 2024-07-02",
        "- Tags: maps, web",
        "",
        "Hi.",
        "",
      ].join("\n")
    );
  });

  it("leaves out the update and tag lines when there are none", () => {
    const text = postToMarkdown(post(), SITE);
    expect(text).not.toContain("Updated");
    expect(text).not.toContain("Tags");
  });

  it("makes site-relative links absolute and leaves other links alone", () => {
    const text = postToMarkdown(
      post(
        {},
        "[a](/projects/x) [b](//cdn.test/y) [c](https://z.test/) [d](#top)"
      ),
      SITE
    );
    expect(text).toContain(
      "[a](https://example.com/projects/x) [b](//cdn.test/y) [c](https://z.test/) [d](#top)"
    );
  });

  it("copes with a post that has no body", () => {
    expect(postToMarkdown({ ...post(), body: undefined }, SITE)).toContain(
      "- Published: 2024-06-01\n\n\n"
    );
  });

  it("uses the heading level it is given", () => {
    expect(postToMarkdown(post(), SITE, "##").startsWith("## A post")).toBe(
      true
    );
  });
});

describe("postsToFullText", () => {
  it("lists every post under the site title", () => {
    const text = postsToFullText(
      [post(), { ...post({ title: "Second" }), id: "second.md" }],
      SITE,
      "Site",
      "Desc."
    );
    expect(text.startsWith("# Site\n\n> Desc.\n")).toBe(true);
    expect(text).toContain("## A post");
    expect(text).toContain("## Second");
    expect(text.indexOf("## A post")).toBeLessThan(text.indexOf("## Second"));
    expect(text.match(/^---$/gm)).toHaveLength(2);
  });
});

describe("buildRobotsTxt", () => {
  it("names every AI agent in the same group as the wildcard", () => {
    const text = buildRobotsTxt(SITE);
    const group = text.split("\n\n")[0];
    expect(group.startsWith("User-agent: *")).toBe(true);
    for (const agent of AI_USER_AGENTS) {
      expect(group).toContain(`User-agent: ${agent}`);
    }
    expect(group).toContain("Allow: /");
    expect(group).toContain("Disallow: /health");
  });

  it("points at the sitemap", () => {
    expect(buildRobotsTxt(SITE)).toContain(
      "Sitemap: https://example.com/sitemap-index.xml"
    );
  });
});
