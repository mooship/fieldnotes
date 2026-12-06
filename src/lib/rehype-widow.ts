/** The slice of a hast node this plugin reads and writes, so tests pass a plain object. */
export interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  children?: HastNode[];
}

const BEFORE_LAST_WORD = /\s+(?=\S+\s*$)/;

function join(node: HastNode): void {
  if (node.tagName === "p") {
    const last = node.children?.at(-1);
    if (last?.type === "text" && last.value !== undefined) {
      if (last.value.trim().split(/\s+/).length > 2) {
        last.value = last.value.replace(BEFORE_LAST_WORD, " ");
      }
    }
  }
  for (const child of node.children ?? []) {
    join(child);
  }
}

/**
Rehype plugin: a paragraph never ends on a lone word. `text-wrap: pretty` still leaves one when the last word is a long hyphenated compound, and a post's wording is the author's, so the last two words are tied with a no-break space instead.
*/
export function rehypeWidow() {
  return join;
}
