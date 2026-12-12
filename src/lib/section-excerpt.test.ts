import { describe, expect, it } from "vitest";
import { firstSections } from "./section-excerpt";

const html = [
  '<h2 id="a">A</h2>',
  "<p>First.</p>",
  '<h2 id="b">B</h2>',
  "<p>Second.</p>",
  "<p>Still second.</p>",
  '<h2 id="c">C</h2>',
  "<p>Third.</p>",
].join("\n");

describe("firstSections", () => {
  it("keeps the first sections, each heading with everything under it", () => {
    expect(firstSections(html, 2)).toBe(
      [
        '<h2 id="a">A</h2>',
        "<p>First.</p>",
        '<h2 id="b">B</h2>',
        "<p>Second.</p>",
        "<p>Still second.</p>",
      ].join("\n")
    );
  });

  it("returns everything when there are fewer sections than asked for", () => {
    expect(firstSections(html, 5)).toBe(html);
  });

  it("drops anything before the first heading", () => {
    expect(firstSections(`<p>Intro.</p>\n${html}`, 1)).toBe(
      '<h2 id="a">A</h2>\n<p>First.</p>'
    );
  });

  it("returns nothing for no sections or no headings", () => {
    expect(firstSections(html, 0)).toBe("");
    expect(firstSections("<p>No headings.</p>", 1)).toBe("");
  });
});
