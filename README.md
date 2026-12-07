# Timothy Brits

My personal site and blog, set out as Petrichor, a small desktop with a panel, a searchable Menu, windows you can minimise, maximise and close, and a few programs (Terminal, Files, Music, Dig Site, Settings, System Monitor and About Petrichor). The Terminal is a small working shell: folders, pipes, redirects, variables, `grep` over the posts and a writable `~/notes` that lives only until the page closes. It's built with Astro, TypeScript 7 and plain CSS. A visible **Plain view** link switches to ordinary reading. There are tags, full-text search, three feeds and generated share images.

## Running it

You need Node 24 or later and pnpm 12.23 or later. `packageManager` pins pnpm 12.23.0 for Corepack and Cloudflare Workers Builds.

```sh
git clone https://github.com/mooship/timothybrits.git
cd timothybrits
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
  scripts/          desktop.ts (windows, view preference, sizing), email.ts
  lib/              Blog, feed, XML, email and easter-egg
                    helpers, each with a test file
  styles/           tokens, base, typography, code, print, desktop
  __mocks__/        Vitest stub for astro:content
public/             Favicons, _headers and other static files
e2e/                Playwright seed and desktop accessibility checks
```

## Editing content

1. Home windows come from `src/sections/`. About me is `intro.md`, Projects is `opensource.md`, Personal is `personal.md` and Malak is `malak.md`. The blog is reached from the Writing desktop icon and Menu entry, not from the home page. `src/pages/index.astro` maps sections to windows.
2. `/now`, `/work`, `/uses` and `/colophon` read the markdown file of the same name in `src/sections/`. The Work page is a short CV, not a second record of employment details.
3. Posts go in `src/content/blog/`. Frontmatter takes `title`, `description`, `pubDate`, `updatedDate`, `draft` and `tags` (an array). `draft: true` keeps a post out of the blog index, all three feeds, the sitemap and `llms.txt`.
4. Run `pnpm run lint`, `pnpm test` and `pnpm run build` before pushing.

### Styles

Colours and spacing are custom properties in `src/styles/tokens.css`; element rules live in `src/styles/base.css`. The shell is `src/layouts/Layout.astro`, window controls are `src/components/DesktopWindow.astro`, geometry is `src/styles/desktop.css` and behaviour is `src/scripts/desktop.ts`.

The look is a desktop with its own name, raindrop mark, icons and palette, rain on warm stone: a warm charcoal bottom panel, light warm stone windows, a fern green accent (Fern, Rain, Clay, Heather and Rowan can be chosen in Settings) and a deep petrol wallpaper (`#0d3a45`), one light scheme for every system colour preference. Print is always black on white. The apps catalogue in `src/lib/apps.ts` feeds the Menu and the desktop icons.

Type is Ubuntu Sans for the interface and reading text and JetBrains Mono for code and the terminal, served locally through Astro's font API (`fontProviders.fontsource()`), which injects the declarations at build time.

### Accessible views

`?view=plain` shows the same content in normal flow and `?view=desktop` brings the windows back. The panel link and the Menu switch the current route, and `timothybrits-view` stores the choice locally. The wallpaper shifts between dawn, day, dusk and night colours with the visitor's local hour, a tap on the bare wallpaper makes a ripple, and a bell in the panel lists new posts, with `timothybrits-seen-posts` remembering which ones were read. The Terminal also has `petal`, a small package manager over the projects, pages and programs. Without JavaScript the site defaults to plain. On a large screen the desktop is a fixed surface: the page does not scroll, each window scrolls its own contents and windows can be dragged by their title bar or moved with Alt and the arrow keys. Below 761px the windows stack and touch scrolling stays native. Print includes all content without the chrome.

Escape on a window or its title bar closes the window; Escape in the Menu closes the Menu. Escape inside the window body (the blog search field, for example) is left alone. Closing returns focus to what opened the window, minimise keeps a button in the window list, and focus never traps the keyboard. Reduced motion removes transitions.

Ink on paper is 12.86:1, links on paper 7.35:1 and panel text on the panel 12.39:1. Desktop targets are at least 24px and phone targets 44px. Run the browser checks after changing focus, controls or layout.

## Stack

- Astro with static output, plus one on-demand `/health` liveness route
- TypeScript 7.1 beta, with `@astrojs/ts-content-mapper` so `tsc` type-checks `.astro` files
- Biome for formatting, linting and import sorting, plus ESLint for Baseline-only CSS and Markdown
- Vitest with happy-dom
- A Lefthook pre-commit hook that formats and lints staged files (`pnpm install` sets it up); unit tests run separately and in CI
- `@astrojs/sitemap` and `astro-pagefind` for the sitemap and search
- Share images drawn with `satori` and `sharp` in the site's own Ubuntu Sans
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

The browser checks cover keyboard controls, main and skip-link focus, footer clearance, the plain-view preference, mobile reflow, reduced motion, content without JavaScript, and WCAG A and AA axe scans at phone and desktop widths. They also run in CI with lint, builds and unit tests on Node 24. They don't prove full accessibility; screen-reader, zoom and touch checks still have to be done by hand.

Pushes to `main` deploy automatically through Cloudflare, so run these checks before you push. Don't run `pnpm run deploy`, `pnpm run deploy:ci` or any `cf` command that touches the production database or secrets by hand without asking first.

## Licence

[MIT](LICENSE)
