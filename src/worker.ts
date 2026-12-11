import astro from "@astrojs/cloudflare/entrypoints/server";
import { markdownPathFor, prefersMarkdown } from "./lib/negotiate";

type Args = Parameters<typeof astro.fetch>;

/**
The Worker entry. A client that asks for `text/markdown` gets the Markdown
copy that the build wrote beside the page; everything else goes to the Astro
handler, which serves the static asset or the on-demand route. `Vary: Accept`
tells caches that one URL has two answers.
*/
export default {
  async fetch(...[request, env, context]: Args) {
    const url = new URL(request.url);
    const method = request.method;
    const wantsMarkdown =
      (method === "GET" || method === "HEAD") &&
      prefersMarkdown(request.headers.get("Accept"));
    const markdownPath = wantsMarkdown
      ? markdownPathFor(url.pathname)
      : undefined;

    if (markdownPath) {
      const copy = await env.ASSETS.fetch(
        new Request(new URL(markdownPath, url), { method })
      );
      if (copy.ok) return withVary(copy);
    }

    return withVary(await astro.fetch(request, env, context));
  },
};

function withVary(response: Response): Response {
  const varied = new Response(response.body, response);
  varied.headers.append("Vary", "Accept");
  return varied;
}
