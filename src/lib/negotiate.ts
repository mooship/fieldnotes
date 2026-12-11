/**
Reads an `Accept` header into media type -> quality, so `q=0` and the
default of 1 are handled the way a client means them.
*/
function parseAccept(accept: string): Map<string, number> {
  const types = new Map<string, number>();
  for (const part of accept.split(",")) {
    const [type, ...parameters] = part.trim().toLowerCase().split(";");
    if (!type) continue;
    const q = parameters
      .map((parameter) => /^\s*q=([\d.]+)\s*$/.exec(parameter)?.[1])
      .find((value) => value !== undefined);
    types.set(type.trim(), q === undefined ? 1 : Number(q));
  }
  return types;
}

/**
True when a client asks for Markdown at least as strongly as HTML. A plain
browser request never names `text/markdown`, so it always gets the page.
*/
export function prefersMarkdown(accept: string | null): boolean {
  if (!accept) return false;
  const types = parseAccept(accept);
  const markdown = types.get("text/markdown") ?? 0;
  const html = Math.max(
    types.get("text/html") ?? 0,
    types.get("application/xhtml+xml") ?? 0
  );
  return markdown > 0 && markdown >= html;
}

/**
The Markdown copy of a page URL, e.g. `/now` -> `/now.md` and `/` ->
`/index.md`. Returns `undefined` for a path that is already a file
(`/og/x.png`, `/blog/post.md`), since only pages have a copy.
*/
export function markdownPathFor(pathname: string): string | undefined {
  const path = pathname.replace(/\/+$/, "");
  if (path === "") return "/index.md";
  const lastSegment = path.slice(path.lastIndexOf("/") + 1);
  return lastSegment.includes(".") ? undefined : `${path}.md`;
}

/**
Names the Markdown file written beside a built HTML file, relative to the
output folder: `index.html` -> `index.md`, `now/index.html` -> `now.md`.
This is the inverse of `markdownPathFor`.
*/
export function markdownFileForHtml(htmlFile: string): string {
  return htmlFile.replace(/\/index\.html$/, ".md").replace(/\.html$/, ".md");
}
