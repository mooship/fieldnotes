# Timothy Brits

My personal site and blog, laid out like a survey sheet and called Datum, after the fixed reference point every measurement on a map is taken from. Warm paper by day, a deep ink chart by night (it follows your system setting), one jacaranda-violet accent, an island map of the site with an optional 3D view, numbered sheets and coordinates in the margin. It reads fine with no JavaScript at all. It's built with Astro, TypeScript 7 and plain CSS, with tags, full-text search, three feeds and generated share images.

## Running it

The Node and pnpm versions you need are `engines` in `package.json`, and `packageManager` pins pnpm for Corepack and Cloudflare Workers Builds.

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
  worker.ts         Worker entry: Markdown for Accept: text/markdown
  integrations/     Build step that writes a Markdown copy of every page
  pages/            Routes: home, /work, /projects, /now, /shelf, /uses,
                    /malak, 404, feeds, robots.txt, llms.txt, llms-full.txt,
                    the blog (posts also as .md) and tags, OG images, /health
  sections/         Markdown for the home sheets and the standalone pages
  content/blog/     Blog posts
  components/       Contour, PostListItem, TagList
  layouts/          Layout.astro (header, sheet strip, footer, SEO)
  scripts/          email.ts, egg.ts (easter eggs), search-a11y.ts
  lib/              Blog, feed, XML, email, contrast and easter-egg
                    helpers, each with a test file
  styles/           tokens, base, typography, shell, code, print
  __mocks__/        Vitest stub for astro:content
public/             Favicons, _headers and other static files
e2e/                Playwright seed, site checks and axe scans
```

## Editing content

1. The home page is `src/pages/index.astro`: a hero (the heading lives in that file, `intro.md` is the line under it), then Projects (`opensource.md`), the island, Writing (the two newest posts) and a short Now (the first two sections of `now.md`). The footer shows `personal.md`. Malak is `malak.md`, on her own page at `/malak` and linked from the footer only.
2. `/now`, `/work`, `/uses` and `/malak` read the markdown file of the same name in `src/sections/`; `/uses` also renders `colophon.md` under "This site", and `/colophon` redirects there. The Work page is a short CV, not a second record of employment details.
3. Posts go in `src/content/blog/`. Frontmatter takes `title`, `description`, `pubDate`, `updatedDate`, `draft`, `featured` and `tags` (an array). `featured: true` puts a post in the Start here list on `/blog`. `draft: true` keeps a post out of the blog index, all three feeds, the sitemap and `llms.txt`.
4. Run `pnpm run lint`, `pnpm test` and `pnpm run build` before pushing.

### Styles

Colours and spacing are custom properties in `src/styles/tokens.css`, in a day set and a night set that switches on `prefers-color-scheme`. Element rules live in `base.css` and `typography.css`; the header, footer, buttons and cards are in `shell.css`. The shell is `src/layouts/Layout.astro`.

Type is Newsreader for reading and headings and JetBrains Mono for coordinates, labels and code, served from the `@fontsource/newsreader` and `@fontsource/jetbrains-mono` packages through Astro's font API (`fontProviders.local()`), which injects the declarations at build time without the network. Print is always black on white.

### Accessibility

Every page is a plain document: real headings, lists and links, a skip link, a 3px focus ring and 44px targets in the chrome. The contour drawings are decorative and hidden from assistive technology. Body text and links hold AAA contrast in both schemes, which `src/lib/contrast.test.ts` asserts from `tokens.css`. Reduced motion removes transitions. Run the browser checks after changing focus, layout or colours.

## Stack

- Astro with static output, plus one on-demand `/health` liveness route
- TypeScript, with `@astrojs/ts-content-mapper` so `tsc` type-checks `.astro` files
- Biome for formatting, linting and import sorting, plus ESLint for Baseline-only CSS and Markdown
- Vitest with happy-dom
- A Lefthook pre-commit hook that formats and lints staged files (`pnpm install` sets it up); unit tests run separately and in CI
- `@astrojs/sitemap` and `astro-pagefind` for the sitemap and search
- Share images drawn with `satori` and `sharp` in the site's own Newsreader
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

The browser checks cover the skip link, nav links, no sideways scroll from 320px up, touch targets, both colour schemes, reduced motion, the easter eggs, content without JavaScript, and WCAG A and AA axe scans of every page at phone and desktop widths in both schemes. They also run in CI with lint, builds and unit tests on Node 24. They don't prove full accessibility; screen-reader, zoom and touch checks still have to be done by hand.

Pushes to `main` deploy automatically through Cloudflare, so run these checks before you push. Don't run `pnpm run deploy`, `pnpm run deploy:ci` or any `cf` command that touches the production database or secrets by hand without asking first.

## Licence

[MIT](LICENSE)
