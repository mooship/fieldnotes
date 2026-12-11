import type { APIContext } from "astro";
import { getSiteUrl } from "../lib/blog";
import { buildRobotsTxt } from "../lib/llm";

/**
Serves `/robots.txt`, allowing all crawlers and pointing them at the sitemap.
*/
export function GET(context: APIContext) {
  return new Response(buildRobotsTxt(getSiteUrl(context.site)), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
