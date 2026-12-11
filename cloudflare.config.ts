import { bindings, defineConfig } from "cf/config";

// The Worker entrypoint and the static assets directory come from
// @astrojs/cloudflare, which hands both to the Cloudflare Vite plugin.
//
// Custom Domains (timothybrits.co.za, www.timothybrits.co.za) are deliberately
// not declared here. The apex has pre-existing DNS records that Cloudflare's
// Custom Domain API refuses to take over automatically, so the domain is
// attached by hand in the dashboard (Workers & Pages, timothybrits, Settings,
// Domains & Routes).
export default defineConfig({
  worker: {
    name: "timothybrits",
    compatibilityDate: "2026-09-24",
    compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
    entrypoint: "./src/worker.ts",
    workersDev: false,
    previewUrls: true,
    placement: { mode: "smart" },
    observability: {
      enabled: true,
      headSamplingRate: 1,
      redactQueryString: true,
      logs: {
        enabled: true,
        headSamplingRate: 1,
        invocationLogs: true,
        persist: true,
      },
      traces: {
        enabled: true,
        headSamplingRate: 1,
        persist: true,
      },
      issues: {
        enabled: true,
      },
    },
    assets: {
      htmlHandling: "drop-trailing-slash",
      notFoundHandling: "404-page",
      runWorkerFirst: [
        "/*",
        "!/_astro/*",
        "!/og/*",
        "!/img/*",
        "!/pagefind/*",
        "!/favicon*",
        "!/android-chrome-*",
        "!/apple-touch-icon.png",
        "!/site.webmanifest",
      ],
    },
    env: {
      ASSETS: bindings.assets(),
    },
  },
});
