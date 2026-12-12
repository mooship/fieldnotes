import type { APIContext } from "astro";
import {
  BLOG_DESCRIPTION,
  getBlogPosts,
  getPostUrl,
  getSiteUrl,
  SITE_TITLE,
} from "../lib/blog";

/**
Serves `/llms.txt`, an AI-crawler-friendly Markdown index of every page
and published post. Draft posts are excluded automatically since it's
built from `getBlogPosts()`.
*/
export async function GET(context: APIContext) {
  const site = getSiteUrl(context.site);
  const posts = await getBlogPosts();

  const lines = [
    `# ${SITE_TITLE}`,
    "",
    `> ${BLOG_DESCRIPTION}`,
    "",
    "## Pages",
    "",
    `- [Blog](${site}/blog): ${BLOG_DESCRIPTION}`,
    `- [Tags](${site}/blog/tags): Browse posts by tag.`,
    `- [Now](${site}/now): What I'm currently working on, reading, and learning.`,
    `- [The shelf](${site}/shelf): The books, shows, games and hobbies I come back to.`,
    `- [Work](${site}/work): Software engineering experience, skills, education and contact details.`,
    `- [Uses](${site}/uses): The tools, hardware, and software I use daily.`,
    `- [Projects](${site}/projects): Open source projects: MapCairn and geolint.`,
    `- [Malak](${site}/malak): Malak is a university student in Gaza, studying remotely. She finished school with top marks and dreams of studying in person, somewhere safe.`,
    `- [Colophon](${site}/colophon): How this site is built, designed, and hosted.`,
    `- [MapCairn](${site}/projects/mapcairn): An open source SDK that puts a finished map interface on MapLibre GL JS.`,
    `- [geolint](${site}/projects/geolint): A GeoJSON linter, a command and a library, that finds mistakes a schema check misses.`,
    "",
    "## Posts",
    "",
    `Each post links to its Markdown copy. [All posts in one file](${site}/llms-full.txt).`,
    "",
    ...posts.map(
      (post) =>
        `- [${post.data.title}](${getPostUrl(site, post.id)}.md): ${post.data.description}`
    ),
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
