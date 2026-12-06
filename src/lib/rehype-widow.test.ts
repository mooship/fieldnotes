import { describe, expect, it } from "vitest";
import { type HastNode, rehypeWidow } from "./rehype-widow";

const text = (value: string): HastNode => ({ type: "text", value });
const element = (tagName: string, ...children: HastNode[]): HastNode => ({
  type: "element",
  tagName,
  children,
});
const firstText = (node: HastNode) => node.children?.[0].value;

describe("rehypeWidow", () => {
  it("joins the last two words of a paragraph with a no-break space", () => {
    const p = element("p", text("the scoreboard still said nothing-nothing."));
    rehypeWidow()(element("div", p));
    expect(firstText(p)).toBe("the scoreboard still said nothing-nothing.");
  });

  it("keeps trailing whitespace and leaves short text alone", () => {
    const trailing = element("p", text("one two three \n"));
    const two = element("p", text("one two"));
    const one = element("p", text("one"));
    rehypeWidow()(element("root", trailing, two, one));
    expect(firstText(trailing)).toBe("one two three \n");
    expect(firstText(two)).toBe("one two");
    expect(firstText(one)).toBe("one");
  });

  it("only touches a paragraph whose last child is text, at any depth", () => {
    const link = element("a", text("a b c"));
    const endsInLink = element("p", text("x y z "), link);
    const empty = element("p");
    const nested = element("blockquote", element("p", text("a b c d")));
    rehypeWidow()(element("root", endsInLink, empty, nested));
    expect(firstText(endsInLink)).toBe("x y z ");
    expect(firstText(link)).toBe("a b c");
    expect(firstText(nested.children?.[0] as HastNode)).toBe("a b c d");
  });

  it("ignores a text node with no value, headings, list items and code", () => {
    const blank = element("p", { type: "text" });
    const h = element("h2", text("a b c"));
    const li = element("li", text("a b c"));
    const code = element("pre", element("code", text("a b c")));
    rehypeWidow()(element("root", blank, h, li, code));
    expect(blank.children?.[0].value).toBeUndefined();
    expect(firstText(h)).toBe("a b c");
    expect(firstText(li)).toBe("a b c");
    expect(firstText(code.children?.[0] as HastNode)).toBe("a b c");
  });
});
