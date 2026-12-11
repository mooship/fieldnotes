import type { APIContext } from "astro";
import { getBlogPosts, getPostSlug, getSiteUrl } from "../../lib/blog";
import { postToMarkdown } from "../../lib/llm";

export async function getStaticPaths() {
  const posts = await getBlogPosts();
  return posts.map((post) => ({
    params: { slug: getPostSlug(post.id) },
    props: { post },
  }));
}

/**
Serves `/blog/<slug>.md`, a post as plain Markdown for agents and readers
who want the text without the page.
*/
export function GET(context: APIContext) {
  const { post } = context.props;
  return new Response(postToMarkdown(post, getSiteUrl(context.site)), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
