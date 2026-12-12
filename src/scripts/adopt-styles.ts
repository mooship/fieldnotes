/**
Adds an egg's styles to the page when the egg first runs. Importing the CSS
file directly would make Astro link it from every page, so the eggs bring
their styles in as text and adopt them instead.
*/
export function adoptStyles(css: string): void {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}
