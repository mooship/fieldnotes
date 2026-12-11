import { getPostUrl } from "./blog";

/**
The post fields the Markdown exports read, so tests can pass a plain fake.
*/
export interface MarkdownPost {
  id: string;
  body?: string;
  data: {
    title: string;
    description: string;
    pubDate: Date;
    updatedDate?: Date;
    tags: string[];
  };
}

/**
AI crawlers and agents named in `robots.txt`. They share the rules of
every other crawler; listing them states that they are welcome.
*/
export const AI_USER_AGENTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Google-Extended",
  "Applebot-Extended",
];

const day = (date: Date) => date.toISOString().slice(0, 10);

/**
Turns site-relative inline Markdown links into absolute ones, because a
standalone `.md` file has no page to resolve them against. Reference-style
links are not handled, and no post uses them.
*/
function absoluteLinks(markdown: string, siteUrl: string): string {
  return markdown.replaceAll(/\]\(\/(?!\/)/g, `](${siteUrl}/`);
}

/**
Builds one post as a standalone Markdown document: title, description,
a short details list, then the body exactly as written.
*/
export function postToMarkdown(
  post: MarkdownPost,
  siteUrl: string,
  heading = "#"
): string {
  const { title, description, pubDate, updatedDate, tags } = post.data;
  const details = [
    `- URL: ${getPostUrl(siteUrl, post.id)}`,
    `- Published: ${day(pubDate)}`,
    ...(updatedDate ? [`- Updated: ${day(updatedDate)}`] : []),
    ...(tags.length > 0 ? [`- Tags: ${tags.join(", ")}`] : []),
  ];
  return [
    `${heading} ${title}`,
    "",
    `> ${description}`,
    "",
    ...details,
    "",
    absoluteLinks((post.body ?? "").trim(), siteUrl),
    "",
  ].join("\n");
}

/**
Builds `llms-full.txt`: the site title and description, then every post in
full under its own `##` heading. Body headings stay as written, so the file
is a plain concatenation rather than a re-levelled document, with a rule
between posts so each one starts clearly.
*/
export function postsToFullText(
  posts: MarkdownPost[],
  siteUrl: string,
  title: string,
  description: string
): string {
  return [
    `# ${title}`,
    "",
    `> ${description}`,
    "",
    ...posts.flatMap((post) => [
      "---",
      "",
      postToMarkdown(post, siteUrl, "##"),
    ]),
  ].join("\n");
}

/**
Builds `robots.txt`: every crawler, the named AI agents included, may read
everything except `/health`, and the sitemap is listed.
*/
export function buildRobotsTxt(siteUrl: string): string {
  return [
    "User-agent: *",
    ...AI_USER_AGENTS.map((agent) => `User-agent: ${agent}`),
    "Allow: /",
    "Disallow: /health",
    "",
    `Sitemap: ${siteUrl}/sitemap-index.xml`,
    "",
    "# Markdown copies of every post are listed in /llms.txt, and all of them in /llms-full.txt.",
    "# if you're reading this file by hand, hello.",
    "# the rest of the site is more interesting, I promise.",
  ].join("\n");
}
