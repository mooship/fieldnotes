import { describe, expect, it } from "vitest";
import { htmlToMarkdown } from "./page-markdown";

const SITE = "https://example.com";
const page = (main: string) =>
  `<!doctype html><html><body><header><a href="/">Home</a></header><main id="main-content">${main}</main><footer>Footer</footer></body></html>`;

describe("htmlToMarkdown", () => {
  it("keeps only the main content", () => {
    const text = htmlToMarkdown(page("<h1>Title</h1><p>Body.</p>"), SITE);
    expect(text).toBe("# Title\n\nBody.\n");
  });

  it("makes site-relative links and images absolute and leaves others", () => {
    const text = htmlToMarkdown(
      page(
        '<p><a href="/now">a</a> <a href="//cdn.test/x">b</a> <a href="https://z.test/">c</a> <a href="#top">d</a> <img src="/img/x.png" alt="x"></p>'
      ),
      SITE
    );
    expect(text).toContain("[a](https://example.com/now)");
    expect(text).toContain("[b](//cdn.test/x)");
    expect(text).toContain("[c](https://z.test/)");
    expect(text).toContain("[d](#top)");
    expect(text).toContain("![x](https://example.com/img/x.png)");
  });

  it("drops scripts, buttons, aria-hidden drawings and print-hidden controls", () => {
    const text = htmlToMarkdown(
      page(
        '<h1>T</h1><script>alert(1)</script><button>Share</button><svg></svg><div aria-hidden="true">petals</div><div class="no-print">contents</div><p>Kept.</p>'
      ),
      SITE
    );
    expect(text).toBe("# T\n\nKept.\n");
  });

  it("drops what a page marks as repeating something else on it", () => {
    const text = htmlToMarkdown(
      page(
        '<h1>T</h1><ul data-markdown="skip"><li><a href="/work">Work</a></li></ul><ol><li><a href="/work">The harbour, Work</a></li></ol>'
      ),
      SITE
    );
    expect(text).toBe(`# T\n\n1. [The harbour, Work](${SITE}/work)\n`);
  });

  it("keeps visually hidden text and other classes", () => {
    const text = htmlToMarkdown(
      page(
        '<p class="meta"><span class="visually-hidden">Published: </span>1 May</p>'
      ),
      SITE
    );
    expect(text).toBe("Published: 1 May\n");
  });

  it("writes lists with dashes, tables and fenced code", () => {
    const text = htmlToMarkdown(
      page(
        "<ul><li>one</li><li>two</li></ul><table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table><pre><code>x = 1</code></pre>"
      ),
      SITE
    );
    expect(text).toContain("- one\n- two");
    expect(text).toContain("| A |");
    expect(text).toContain("```\nx = 1\n```");
  });

  it("converts the whole document when there is no main", () => {
    expect(htmlToMarkdown("<p>Plain.</p>", SITE)).toBe("Plain.\n");
  });
});
