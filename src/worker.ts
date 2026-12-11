import astro from "@astrojs/cloudflare/entrypoints/server";
import { markdownCopyFor } from "./lib/negotiate";

type Args = Parameters<typeof astro.fetch>;

/**
The Worker entry. It asks the assets binding first, with the client's own
request so redirects from `public/_redirects` come back as redirects instead
of being followed. A client that sends `Accept: text/markdown` gets the
page's Markdown copy, which the build wrote beside it. Anything the assets
do not have (`/health`, unknown paths) goes to the Astro handler. `Vary:
Accept` tells caches that one URL has two answers.
*/
export default {
  async fetch(...[request, env, context]: Args) {
    if (request.method === "GET" || request.method === "HEAD") {
      const url = new URL(request.url);
      const markdownPath = markdownCopyFor(
        request.method,
        request.headers.get("Accept"),
        url.pathname
      );

      if (markdownPath) {
        const copy = await env.ASSETS.fetch(
          new Request(new URL(markdownPath, url), request)
        );
        if (copy.ok) return withVary(copy);
      }

      const asset = await env.ASSETS.fetch(request);
      if (asset.status !== 404) return withVary(asset);
    }

    return withVary(await astro.fetch(request, env, context));
  },
};

function withVary(response: Response): Response {
  const varied = new Response(response.body, response);
  varied.headers.append("Vary", "Accept");
  return varied;
}
