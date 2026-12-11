import type { APIContext } from "astro";
import {
  BLOG_DESCRIPTION,
  getBlogPosts,
  getSiteUrl,
  SITE_TITLE,
} from "../lib/blog";
import { postsToFullText } from "../lib/llm";

/**
Serves `/llms-full.txt`, every published post in full as one Markdown file.
*/
export async function GET(context: APIContext) {
  const posts = await getBlogPosts();
  return new Response(
    postsToFullText(
      posts,
      getSiteUrl(context.site),
      SITE_TITLE,
      BLOG_DESCRIPTION
    ),
    { headers: { "Content-Type": "text/markdown; charset=utf-8" } }
  );
}
