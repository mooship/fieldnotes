# Timothy Brits

My personal site and blog, set out as a Metal Gear Solid codec screen. It's built with Astro, TypeScript 7 and plain CSS. Content sits in codec-style windows you can drag, close and reopen, with a terminal, a file explorer, a small game and a music player, and a visible **Skip the OS** link switches to ordinary reading. There are tags, full-text search, three feeds and generated share images. The repository and the Cloudflare resources still use the old `fieldnotes` name.

## Running it

You need Node 24 or later and pnpm 12.23 or later. `packageManager` pins pnpm 12.23.0 for Corepack and Cloudflare Workers Builds.

```sh
git clone https://github.com/mooship/fieldnotes.git
cd fieldnotes
pnpm install
pnpm run dev
```

The dev server runs at http://localhost:4321.

## Scripts

| Script                      | What it does                                                        |
| --------------------------- | ------------------------------------------------------------------- |
| `pnpm run dev`              | Local dev server                                                    |
| `pnpm run build`            | Type check, then production build                                   |
| `pnpm run lint`             | Biome and ESLint with auto-fix (code, CSS, Markdown)                |
| `pnpm run lint:check`       | The same lint without auto-fix (what CI runs)                       |
| `pnpm run preview`          | Build, then serve the build with `astro preview` and local bindings |
| `pnpm run deploy`           | Build, then `cf deploy` to Cloudflare Workers                       |
| `pnpm run deploy:ci`        | Run `cf deploy` (what Cloudflare runs)                              |
| `pnpm run format`           | Biome format (not `.astro` files)                                   |
| `pnpm test`                 | Vitest unit tests                                                   |
| `pnpm run test:coverage`    | Check 100% coverage in `src/lib`                                    |
| `pnpm run test:e2e`         | Browser regressions and axe scans against the built Worker          |
| `pnpm run lighthouse`       | Lighthouse CI against the built site (blocking in CI)               |

## Layout of the repo

```text
src/
  pages/            Routes: home, /now, /work, /uses, /colophon, 404, feeds,
                    robots.txt, llms.txt, the blog and tags, OG images,
                    /health
  sections/         Markdown for the home windows and the standalone pages
  content/blog/     Blog posts
  components/       DesktopWindow, Icon, PostListItem, TagList
  layouts/          Layout.astro (desktop and reading pages)
  scripts/          desktop.ts (windows, view preference, sizing), programs.ts
                    (terminal, explorer, game, music), taskbar.ts, audio.ts, email.ts
  lib/              Blog, feed, XML, email, sound, terminal, game and music
                    helpers, each with a test file
  styles/           tokens, base, typography, code, print, desktop
  __mocks__/        Vitest stub for astro:content
public/             Favicons, _headers and other static files
e2e/                Playwright seed and desktop accessibility checks
```

## Editing content

1. Home windows come from `src/sections/`. About me is `intro.md`, Projects combines `opensource.md` and `support.md`, and Personal is `personal.md`. Writing lists the four latest posts. `src/pages/index.astro` maps sections to windows.
2. `/now`, `/work`, `/uses` and `/colophon` read the markdown file of the same name in `src/sections/`. The Work page is a short CV, not a second record of employment details.
3. Posts go in `src/content/blog/`. Frontmatter takes `title`, `description`, `pubDate`, `updatedDate`, `draft` and `tags` (an array). `draft: true` keeps a post out of the blog index, all three feeds, the sitemap and `llms.txt`.
4. Run `pnpm run lint`, `pnpm test` and `pnpm run build` before pushing.

### Styles

Colours and spacing are custom properties in `src/styles/tokens.css`; element rules live in `src/styles/base.css`. The shell is `src/layouts/Layout.astro`, window controls are `src/components/DesktopWindow.astro`, geometry is `src/styles/desktop.css` and behaviour is `src/scripts/desktop.ts`.

The look is a Metal Gear Solid codec-style terminal with one dark palette for every system colour preference: desktop `#020b09`, paper `#06201a`, ink `#8cf5c8`, signal `#56d8f2`, with a `#14634c` hard shadow. Scanlines and the title-bar cursor are CSS only and switch off under reduced motion. There is no manual toggle, and print is always black on white.

Type is VT323 for display and IBM Plex Mono for body and code, served locally through Astro's font API (`fontProviders.fontsource()`), which injects the declarations at build time.

### Accessible views

`?view=plain` shows the same content in normal flow and `?view=desktop` brings the windows back. The menu-bar link switches the current route, and `fieldnotes-view` stores the choice locally. Without JavaScript the site defaults to plain. Below 761px the windows stack and touch scrolling stays native. Print includes all content without the chrome.

Focus a window's title bar and use the arrow keys to move it, or use the directional buttons in its actions menu. Escape on the title bar closes the actions menu if it's open, and otherwise closes the window. The footer has an opt-in **Sound** button: it is off by default and the blips are generated in the browser, with no audio files. Escape inside the window body (the blog search field, for example) is left alone. Closing returns focus to the launcher, and reopening brings the window back. Focus never traps the keyboard. Reduced motion removes transitions.

Ink on paper is 13.02:1 and signal on paper is 10.17:1; signal on the desktop colour is 11.86:1. Desktop targets are at least 24px and phone close boxes 44px. Run the browser checks after changing focus, controls or layout.

## Stack

- Astro with static output, plus one on-demand `/health` liveness route
- TypeScript 7.1 beta, with `@astrojs/ts-content-mapper` so `tsc` type-checks `.astro` files
- Biome for formatting, linting and import sorting, plus ESLint for Baseline-only CSS and Markdown
- Vitest with happy-dom
- A Lefthook pre-commit hook that formats and lints staged files (`pnpm install` sets it up); unit tests run separately and in CI
- `@astrojs/sitemap` and `astro-pagefind` for the sitemap and search
- Share images drawn with `satori` and `sharp` in the site's own VT323 and IBM Plex Mono
- RSS, Atom and JSON feeds
- Cloudflare Workers through `@astrojs/cloudflare`. `public/_headers` sets a strict CSP and cache rules for that host, so any new external script, font, image or API call needs an entry there too.

The build would run on most Astro hosts, but this repo is set up for Cloudflare Workers: `cloudflare.config.ts` declares the static assets binding and the Worker settings.

## Before a big push

```sh
pnpm run lint
pnpm test
pnpm run build
pnpm run test:e2e
```

The browser checks cover keyboard controls, main and skip-link focus, footer clearance, the plain-view preference, mobile reflow, reduced motion, content without JavaScript, and WCAG A and AA axe scans at phone and desktop widths in light and dark. They also run in CI with lint, builds and unit tests on Node 24. They don't prove full accessibility; screen-reader, zoom and touch checks still have to be done by hand.

Pushes to `main` deploy automatically through Cloudflare, so run these checks before you push. Don't run `pnpm run deploy`, `pnpm run deploy:ci` or any `cf` command that touches the production database or secrets by hand without asking first.

## Licence

[MIT](LICENSE)
