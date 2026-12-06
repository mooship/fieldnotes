import {
  formatDate,
  getBlogPosts,
  getPostSlug,
  markdownToText,
} from "../lib/blog";
import { buildTerminalIndex } from "../lib/terminal-index";

/**
Serves `/terminal-index.json`, the plain text of every post. The Terminal
fetches it the first time a command needs post text, so no page carries it.
*/
export async function GET() {
  const posts = await getBlogPosts();
  const index = buildTerminalIndex(
    posts.map((post) => ({
      slug: getPostSlug(post.id),
      title: post.data.title,
      date: formatDate(post.data.pubDate),
      tags: post.data.tags,
      body: post.body ?? "",
    })),
    markdownToText
  );
  return new Response(JSON.stringify(index), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
