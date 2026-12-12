import { readdirSync, readFileSync } from "node:fs";
import cloudflare from "@astrojs/cloudflare";
import { unified } from "@astrojs/markdown-remark";
import sitemap from "@astrojs/sitemap";
import { defineConfig, fontProviders } from "astro/config";
import pagefind from "astro-pagefind";
import rehypeExternalLinks from "rehype-external-links";
import remarkSmartypants from "remark-smartypants";
import { markdownPages } from "./src/integrations/markdown-pages.ts";
import { codeTheme } from "./src/lib/code-theme.ts";
import {
  EXTERNAL_LINKS_OPTIONS,
  SMARTYPANTS_OPTIONS,
} from "./src/lib/markdown-config.ts";
import { rehypeWidow } from "./src/lib/rehype-widow.ts";
import { postLastmod, withLastmod } from "./src/lib/sitemap.ts";

// The config cannot import `astro:content`, so `getBlogPosts()` is out of
// reach here: read each post's frontmatter dates directly.
const POSTS_DIR = new URL("./src/content/blog/", import.meta.url);
const lastmods = new Map(
  readdirSync(POSTS_DIR)
    .filter((file) => file.endsWith(".md"))
    .flatMap((file) => {
      const lastmod = postLastmod(
        readFileSync(new URL(file, POSTS_DIR), "utf8")
      );
      return lastmod ? [[file.replace(/\.md$/, ""), lastmod]] : [];
    })
);

/**
 * One local font variant per weight and style, pointing at the latin woff2
 * and woff files that the `@fontsource/<id>` package ships.
 * @param {string} id
 * @param {number[]} weights
 * @param {("normal" | "italic")[]} styles
 */
function fontsourceVariants(id, weights, styles) {
  return weights.flatMap((weight) =>
    styles.map((style) => {
      const file = `@fontsource/${id}/files/${id}-latin-${weight}-${style}`;
      return { weight, style, src: [`${file}.woff2`, `${file}.woff`] };
    })
  );
}

export default defineConfig({
  site: "https://timothybrits.co.za",
  trailingSlash: "never",
  output: "static",
  session: false,
  adapter: cloudflare({
    // Prerendered pages (everything except /health) build
    // through plain Node rather than a workerd sandbox: og/[slug].png.ts
    // uses satori+sharp, and node:fs for font loading, neither compatible
    // with workerd's build-time restrictions (no native modules).
    prerenderEnvironment: "node",
    // The site doesn't use Astro's image pipeline (astro:assets is only
    // used for Font, not <Image>), so skip provisioning a Cloudflare
    // Images binding the adapter would otherwise enable by default.
    imageService: "passthrough",
    // Applies public/_headers and _redirects in `astro dev` too. The production
    // build and `astro preview` stay the reference for headers.
    experimental: { headersAndRedirectsDevModeSupport: true },
    // The runtime types redeclare DOM globals (Element, Response) and break
    // the typecheck of client-side <script> blocks. Passed straight through to
    // the Cloudflare Vite plugin, which the adapter does not type.
    types: { includeRuntime: false },
  }),
  // Served from the @fontsource packages through the local provider, so the
  // build never needs the network and fails if a file is missing.
  fonts: [
    {
      provider: fontProviders.local(),
      name: "JetBrains Mono",
      cssVariable: "--font-mono",
      fallbacks: ["ui-monospace", "monospace"],
      options: {
        variants: fontsourceVariants("jetbrains-mono", [400, 600], ["normal"]),
      },
    },
    {
      provider: fontProviders.local(),
      name: "Newsreader",
      cssVariable: "--font-serif",
      fallbacks: ["Georgia", "serif"],
      options: {
        variants: fontsourceVariants(
          "newsreader",
          [400, 500, 600],
          ["normal", "italic"]
        ),
      },
    },
  ],
  cacheDir: "./.astro-cache",
  build: {
    inlineStylesheets: "never",
  },
  vite: {
    build: {
      // Astro inlines small page scripts; keeping them as files lets the CSP
      // drop 'unsafe-inline' from script-src.
      assetsInlineLimit: 0,
    },
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: "viewport",
  },
  markdown: {
    processor: unified({
      remarkPlugins: [[remarkSmartypants, SMARTYPANTS_OPTIONS]],
      rehypePlugins: [
        [rehypeExternalLinks, EXTERNAL_LINKS_OPTIONS],
        rehypeWidow,
      ],
    }),
    shikiConfig: {
      // Code blocks stay light in both schemes, so one theme is enough.
      // code.css reads its --shiki-light variables.
      themes: { light: codeTheme },
      defaultColor: false,
    },
  },
  integrations: [
    sitemap({ serialize: (item) => withLastmod(item, lastmods) }),
    pagefind(),
    markdownPages(),
  ],
});
