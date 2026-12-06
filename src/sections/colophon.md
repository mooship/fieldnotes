## Built with

- [Astro](https://astro.build), with static output and no client-side framework
- [VT323](https://fontsource.org/fonts/vt323) for headings and window titles, [IBM Plex Mono](https://fontsource.org/fonts/ibm-plex-mono) for reading and code
- [Pagefind](https://pagefind.app) for full-text search. The index is built with the site, so search needs no server.
- [Satori](https://github.com/vercel/satori) and [Sharp](https://sharp.pixelplumbing.com) generate the Open Graph image for every post at build time
- RSS, Atom, and JSON Feed, all rendered from the same post data
- Hosted on Cloudflare Workers

## Design

A small codec-style terminal: framed panels with corner brackets, scanlined title bars, square corners and a faint phosphor glow. The icons are drawn by hand on a 16 by 16 pixel grid, one colour plus the window surface. The palette is near-black green with mint ink and a cyan accent, the same for every system colour preference.

The menu bar's **Skip the OS** link switches to a conventional reading view. That preference is stored locally in your browser, not sent to a server. The same goes for the footer's **Sound** button: the sounds are off until you switch them on, and they are generated in your browser rather than loaded from files. On phones, windows stack in a simple vertical flow. Without JavaScript, the site defaults to the conventional view.

## Performance and privacy

No tracking scripts beyond [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/), which is cookieless and doesn't fingerprint. Fonts and search assets are served from this site.

## Source

The whole site is open source: [github.com/mooship/fieldnotes](https://github.com/mooship/fieldnotes), MIT licensed. If something looks broken, that repo is where to say so.
