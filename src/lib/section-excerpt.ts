/**
Returns the first `count` sections of rendered Markdown, each an `<h2>` with
everything up to the next one, so a page can show part of a section file
without a second copy of its words. Anything before the first heading is
left out.
*/
export function firstSections(html: string, count: number): string {
  const sections = html
    .split(/(?=<h2[\s>])/)
    .filter((part) => part.startsWith("<h2"));
  return sections.slice(0, count).join("").trimEnd();
}
