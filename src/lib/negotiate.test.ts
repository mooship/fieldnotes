import { describe, expect, it } from "vitest";
import {
  isCopiedPage,
  markdownCopyFor,
  markdownFileForHtml,
  markdownPathFor,
  prefersMarkdown,
} from "./negotiate";

describe("prefersMarkdown", () => {
  it.each([
    ["text/markdown", true],
    ["text/markdown, text/html", true],
    ["text/markdown, text/html;q=0.5", true],
    ["TEXT/Markdown;q=0.9, text/html;q=0.8", true],
    ["text/html, text/markdown;q=0.5", false],
    ["text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", false],
    ["text/markdown;q=0", false],
    ["*/*", false],
    ["", false],
    [null, false],
  ])("%s -> %s", (accept, expected) => {
    expect(prefersMarkdown(accept)).toBe(expected);
  });

  it("weighs application/xhtml+xml as HTML", () => {
    expect(
      prefersMarkdown("text/markdown;q=0.4, application/xhtml+xml;q=0.8")
    ).toBe(false);
  });

  it("ignores empty list entries and unrelated parameters", () => {
    expect(prefersMarkdown(", text/markdown;charset=utf-8,")).toBe(true);
  });
});

describe("markdownPathFor", () => {
  it.each([
    ["/", "/index.md"],
    ["/now", "/now.md"],
    ["/now/", "/now.md"],
    ["/blog/geolint", "/blog/geolint.md"],
    ["/blog/tags/gis", "/blog/tags/gis.md"],
    ["/blog/geolint.md", undefined],
    ["/og/default.png", undefined],
    ["/rss.xml", undefined],
  ])("%s -> %s", (pathname, expected) => {
    expect(markdownPathFor(pathname)).toBe(expected);
  });
});

describe("markdownFileForHtml", () => {
  it.each([
    ["index.html", "index.md"],
    ["now/index.html", "now.md"],
    ["blog/tags/gis/index.html", "blog/tags/gis.md"],
    ["404.html", "404.md"],
  ])("%s -> %s", (file, expected) => {
    expect(markdownFileForHtml(file)).toBe(expected);
  });
});

describe("markdownCopyFor", () => {
  it("returns the copy for a GET or HEAD that asks for Markdown", () => {
    expect(markdownCopyFor("GET", "text/markdown", "/now")).toBe("/now.md");
    expect(markdownCopyFor("HEAD", "text/markdown", "/")).toBe("/index.md");
  });

  it("returns nothing for other methods, browsers and files", () => {
    expect(markdownCopyFor("POST", "text/markdown", "/now")).toBeUndefined();
    expect(markdownCopyFor("GET", "text/html", "/now")).toBeUndefined();
    expect(markdownCopyFor("GET", null, "/now")).toBeUndefined();
    expect(markdownCopyFor("GET", "text/markdown", "/a.png")).toBeUndefined();
  });
});

describe("isCopiedPage", () => {
  it.each([
    ["index.html", true],
    ["blog/tags/gis/index.html", true],
    ["404.html", false],
    ["pagefind/fragment/en_x.html", false],
    ["feed.json", false],
  ])("%s -> %s", (file, expected) => {
    expect(isCopiedPage(file)).toBe(expected);
  });
});
