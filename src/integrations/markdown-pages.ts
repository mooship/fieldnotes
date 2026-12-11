import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { markdownFileForHtml } from "../lib/negotiate.ts";
import { htmlToMarkdown } from "../lib/page-markdown.ts";

const SKIPPED = new Set(["404.html"]);

/**
Writes a Markdown copy beside every built page (`now/index.html` gets
`now.md`), which the Worker serves to clients that send
`Accept: text/markdown`. A copy that a route already produced, such as a
post's own source at `/blog/<slug>.md`, is kept as it is.
*/
export function markdownPages(): AstroIntegration {
  let site = "";
  return {
    name: "markdown-pages",
    hooks: {
      "astro:config:done": ({ config }) => {
        site = (config.site ?? "").replace(/\/$/, "");
      },
      "astro:build:done": async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const files = await readdir(root, { recursive: true });
        const pages = files.filter(
          (file) =>
            file.endsWith(".html") &&
            !file.startsWith("pagefind/") &&
            !SKIPPED.has(file)
        );
        let written = 0;
        for (const page of pages) {
          const target = `${root}/${markdownFileForHtml(page)}`;
          if (existsSync(target)) continue;
          const html = await readFile(`${root}/${page}`, "utf8");
          await writeFile(target, htmlToMarkdown(html, site));
          written += 1;
        }
        logger.info(`wrote ${written} Markdown copies`);
      },
    },
  };
}
