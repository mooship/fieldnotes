## Built with

- [Astro](https://astro.build), with static output and no client-side framework
- [Newsreader](https://fontsource.org/fonts/newsreader) for reading and headings, [JetBrains Mono](https://fontsource.org/fonts/jetbrains-mono) for code, coordinates and metadata
- [Pagefind](https://pagefind.app) for full-text search. The index is built with the site, so search needs no server.
- [Satori](https://github.com/vercel/satori) and [Sharp](https://sharp.pixelplumbing.com) generate the Open Graph image for every post at build time
- RSS, Atom, and JSON Feed, all rendered from the same post data
- Hosted on Cloudflare Workers

## Design

The site is laid out like a survey sheet, and it is called Datum, after the fixed reference point every measurement on a map is taken from. Pages are numbered sheets with a thin double rule, coordinates in the margin and a long, comfortable reading column. The contour lines are decoration only and are hidden from screen readers. Nothing pretends to be an app: there is no JavaScript needed to read any page.

The palette is warm paper and near-black ink with one accent, jacaranda violet, after Pretoria in October. It follows your system setting, so after dark it becomes a deep ink chart with a lilac accent. Body text and links pass WCAG AAA contrast in both. Motion is limited to what the browser does by itself, and reduced-motion preferences are respected.

An earlier version of this site was a small desktop with draggable windows, a terminal and a few games. It is still in the git history.

## Performance and privacy

No tracking scripts beyond [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/), which is cookieless and doesn't fingerprint. Fonts and search assets are served from this site.

## Source

The whole site is open source: [github.com/mooship/timothybrits](https://github.com/mooship/timothybrits), MIT licensed. If something looks broken, that repo is where to say so.
