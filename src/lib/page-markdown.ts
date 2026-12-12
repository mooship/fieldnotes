import rehypeParse from "rehype-parse";
import rehypeRemark from "rehype-remark";
import remarkGfm from "remark-gfm";
import remarkStringify from "remark-stringify";
import { unified } from "unified";

interface HastNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

const DROPPED_TAGS = new Set([
  "script",
  "style",
  "svg",
  "button",
  "noscript",
  "template",
]);

const URL_PROPERTIES = ["href", "src"];

/**
Chrome that means nothing in text: scripts, buttons, decorative drawings
(`aria-hidden`), anything hidden from print, such as the share controls,
reading progress bar and contents list, and anything marked
`data-markdown="skip"` because it repeats something else on the page, such as
the island's map labels.
*/
function isChrome(node: HastNode): boolean {
  if (node.tagName && DROPPED_TAGS.has(node.tagName)) return true;
  const { ariaHidden, className, dataMarkdown } = node.properties ?? {};
  return (
    ariaHidden === "true" ||
    dataMarkdown === "skip" ||
    (Array.isArray(className) && className.includes("no-print"))
  );
}

function findMain(node: HastNode): HastNode | undefined {
  if (node.tagName === "main") return node;
  for (const child of node.children ?? []) {
    const found = findMain(child);
    if (found) return found;
  }
  return undefined;
}

/**
Removes chrome from a tree in place and turns site-relative links and image
paths absolute, since a Markdown file has no page to resolve them against.
*/
function tidy(node: HastNode, siteUrl: string): void {
  if (node.children) {
    node.children = node.children.filter((child) => !isChrome(child));
  }
  for (const name of URL_PROPERTIES) {
    const value = node.properties?.[name];
    if (typeof value === "string" && /^\/(?!\/)/.test(value)) {
      (node.properties as Record<string, unknown>)[name] = siteUrl + value;
    }
  }
  for (const child of node.children ?? []) tidy(child, siteUrl);
}

/**
Unified plugin: keeps only the `<main>` of a page, tidied. A page without
a `<main>` is left as it is.
*/
function mainContent(siteUrl: string) {
  return (tree: HastNode) => {
    const main = findMain(tree);
    if (!main) return;
    tidy(main, siteUrl);
    tree.children = [main];
  };
}

/**
Converts a built page to Markdown: its `<main>` only, without scripts,
buttons, decorative drawings or print-hidden controls, and with absolute
links. One mechanism for every page, so a new page needs no extra code.
*/
export function htmlToMarkdown(html: string, siteUrl: string): string {
  return String(
    unified()
      .use(rehypeParse)
      .use(mainContent, siteUrl)
      .use(rehypeRemark)
      .use(remarkGfm)
      .use(remarkStringify, { bullet: "-", rule: "-" })
      .processSync(html)
  )
    .trim()
    .concat("\n");
}
