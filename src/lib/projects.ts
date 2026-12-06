export interface Project {
  name: string;
  url: string;
  description: string;
}

const ITEM = /<li[^>]*>([\s\S]*?)<\/li>/g;
const HEADING = /<h3[^>]*>([^<]*)<\/h3>/;
const FIRST_ANCHOR = /<a\s[^>]*?href="([^"]*)"[^>]*>([^<]*)<\/a>/;
const DESCRIPTION = /<p class="project-desc">([\s\S]*?)<\/p>/;
const FIRST_SENTENCE = /^.*?\.(?=\s|$)/;

export function projectSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function firstSentence(html: string): string {
  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return FIRST_SENTENCE.exec(text)?.[0] ?? text;
}

/**
Reads the open source projects out of the raw section markdown, so the
Terminal's package list always matches what the Projects window shows. The
heading names a project when there is one. Only the first link of each list
item counts, and only an https one: a link the site did not write can never
become something the Terminal opens.
*/
export function parseProjects(markdown: string): Project[] {
  const projects: Project[] = [];
  for (const [, item] of markdown.matchAll(ITEM)) {
    const anchor = FIRST_ANCHOR.exec(item);
    if (!anchor?.[1].startsWith("https://")) {
      continue;
    }
    const description = DESCRIPTION.exec(item)?.[1] ?? "";
    projects.push({
      name: projectSlug(HEADING.exec(item)?.[1] ?? anchor[2]),
      url: anchor[1],
      description: firstSentence(description),
    });
  }
  return projects;
}
