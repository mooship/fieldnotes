## Built with

- [Astro](https://astro.build), with static output and no client-side framework
- [Ubuntu Sans](https://fontsource.org/fonts/ubuntu-sans) for the interface and reading, [JetBrains Mono](https://fontsource.org/fonts/jetbrains-mono) for code and the terminal
- [Pagefind](https://pagefind.app) for full-text search. The index is built with the site, so search needs no server.
- [Satori](https://github.com/vercel/satori) and [Sharp](https://sharp.pixelplumbing.com) generate the Open Graph image for every post at build time
- RSS, Atom, and JSON Feed, all rendered from the same post data
- Hosted on Cloudflare Workers

## Design

A small desktop called Petrichor, after the smell of rain on dry ground. It borrows the layout of Linux Mint's Cinnamon (a dark panel along the bottom, a searchable menu, light windows with minimise, maximise and close) but the name, the raindrop mark, the icons and the colours are its own. The wallpaper is a deep petrol with faint ripples that changes with the hour, the windows are warm stone and the accent is a fern green you can change in Settings. Terminal, Files, Music and Dig Site (a small logic game about rocks and fossils) are programs inside it, and the small interface sounds stay off until you switch them on from the panel.

The **Plain view** link in the panel switches to a conventional reading view. That preference is stored locally in your browser, not sent to a server. On phones, windows stack in a simple vertical flow. Without JavaScript, the site defaults to the conventional view.

## Performance and privacy

No tracking scripts beyond [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/), which is cookieless and doesn't fingerprint. Fonts and search assets are served from this site.

## Source

The whole site is open source: [github.com/mooship/timothybrits](https://github.com/mooship/timothybrits), MIT licensed. If something looks broken, that repo is where to say so.
