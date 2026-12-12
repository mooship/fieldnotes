### Built with

- [Astro](https://astro.build), with static output and no client-side framework.
- [Newsreader](https://fontsource.org/fonts/newsreader) for reading and headings, [JetBrains Mono](https://fontsource.org/fonts/jetbrains-mono) for code, coordinates and metadata.
- [Pagefind](https://pagefind.app) for full-text search. The index is built with the site, so search needs no server.
- [Satori](https://github.com/vercel/satori) and [Sharp](https://sharp.pixelplumbing.com) generate the Open Graph image for every post at build time.
- RSS, Atom and JSON Feed, all rendered from the same post data.
- Hosted on Cloudflare Workers.

### Design

The site is laid out like a survey sheet, and it is called Datum, after the fixed reference point every measurement on a map is taken from. Each page is a sheet, with its name and the coordinates of Pretoria along the top, ruled lines between sections, a double rule above the footer and a long, comfortable reading column. The drawings are decoration only and are hidden from screen readers. You don't need JavaScript to read any page.

The palette is warm paper and near-black ink with one accent, jacaranda violet, after Pretoria in October. It follows your system setting, so in dark mode it becomes a deep ink chart with a lilac accent. The island on the home page is drawn from one height field: as a contour map in SVG, and, if you ask for it, as a 3D tropical island in three.js that only loads when you press the button. Body text and links pass WCAG AAA contrast in both colour schemes. Motion is limited to CSS transitions, the 3D views you choose to open and a few small easter eggs, and it all stops under a reduced-motion preference.

### Performance and privacy

No tracking scripts beyond [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/), which is cookieless and doesn't fingerprint. Fonts and search assets are served from this site.

### Source

The whole site is open source: [github.com/mooship/timothybrits](https://github.com/mooship/timothybrits), MIT licensed. If something looks broken, that repo is where to say so.
