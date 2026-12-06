import cloudflare from "@astrojs/cloudflare";
import { unified } from "@astrojs/markdown-remark";
import sitemap from "@astrojs/sitemap";
import { defineConfig, fontProviders } from "astro/config";
import pagefind from "astro-pagefind";
import rehypeExternalLinks from "rehype-external-links";
import remarkSmartypants from "remark-smartypants";
import { codeTheme } from "./src/lib/code-theme.ts";
import {
  EXTERNAL_LINKS_OPTIONS,
  SMARTYPANTS_OPTIONS,
} from "./src/lib/markdown-config.ts";
import { rehypeWidow } from "./src/lib/rehype-widow.ts";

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
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: "JetBrains Mono",
      cssVariable: "--font-mono",
      weights: [400, 600],
      styles: ["normal"],
      fallbacks: ["ui-monospace", "monospace"],
    },
    {
      provider: fontProviders.fontsource(),
      name: "Ubuntu Sans",
      cssVariable: "--font-sans",
      weights: [400, 500, 600],
      styles: ["normal"],
      fallbacks: ["system-ui", "sans-serif"],
    },
  ],
  cacheDir: "./.astro-cache",
  build: {
    inlineStylesheets: "never",
  },
  vite: {
    define: {
      __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
    },
    build: {
      // Force every component script to its own external, immutable-cached
      // /_astro/*.js file rather than inlined into the page. A page with any
      // inline `<script type="module">` (no src) makes the ClientRouter
      // inject a `data:application/javascript,` synchronization barrier on
      // every soft navigation, which this site's CSP (script-src has no
      // data:) then blocks. Keeping every script external avoids the
      // barrier entirely instead of relaxing the CSP to allow it.
      assetsInlineLimit: (file) => (file.endsWith(".js") ? false : undefined),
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
      themes: {
        light: codeTheme,
        dark: "min-dark",
      },
      defaultColor: false,
    },
  },
  integrations: [sitemap(), pagefind()],
});
