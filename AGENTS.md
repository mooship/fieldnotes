# AGENTS.md

Instructions for anyone, human or AI, working on this repository. This is the one set of agent instructions: `CLAUDE.md` imports it and adds only what is specific to Claude Code, so every shared rule goes here. Setup, scripts, the repo layout and how to edit content are in [README.md](README.md).

## About

Timothy Brits is a personal site and blog built with Astro, hosted on Cloudflare Workers via the `@astrojs/cloudflare` adapter. Public branding uses the author's full name; the repository, Worker and browser-storage keys are all named `timothybrits`. The home page renders at `/` and the blog lives at `/blog`. Every page is prerendered (`output: "static"`) except `/health` (liveness), which is on demand.

## Commands

```bash
pnpm run dev           # start dev server (cf workers types, then astro dev)
pnpm run build         # cf workers types, typecheck, then astro build
pnpm run typecheck     # astro sync, then tsc with the Astro content mapper (checks .astro files too)
pnpm run lint          # biome check --write, then ESLint --fix for CSS and Markdown
pnpm run lint:check    # the same checks without writing: what CI runs
pnpm run format        # biome format --write (.astro files are not formatted, see Conventions)
pnpm run preview       # build, then `astro preview`: the built Worker and static assets in workerd, with local bindings
pnpm run deploy        # build, then `cf deploy`: never run without the user's explicit go-ahead, see Safety
pnpm run deploy:ci     # `cf deploy` without a build: what Workers Builds runs, see Deployment
pnpm test             # run Vitest unit tests
pnpm run test:coverage # run Vitest with coverage: CI fails under 100% lines/branches/functions/statements in src/lib
pnpm run test:e2e      # run Playwright against the built Worker (`pnpm run preview` on port 8788, or `E2E_PORT`); also runs in CI
pnpm run lighthouse    # run Lighthouse CI against the built site (median of 3 runs; blocking in CI, see CI)
```

`pnpm run build` regenerates Cloudflare binding types (`cf workers types --include-runtime=false` into `.cloudflare/types/index.d.ts`), type-checks, then builds. The Cloudflare Vite plugin rewrites that file on every sync and build, so `astro.config.mjs` also passes `types: { includeRuntime: false }`. The full runtime type set is switched off because it pulls in Cloudflare's `HTMLRewriter` `Element` type, which collides with DOM's `Element.append` and breaks type-checking on every client-side `<script>` block. `Env` is still generated from `cloudflare.config.ts`; nothing imports `cloudflare:workers` at the moment.

TypeScript is 7.1 beta, pinned to the exact version (a caret range resolves to nightly builds). `@astrojs/ts-content-mapper` is registered in `tsconfig.json` and `--runExternalCode` lets `tsc` run it, so frontmatter and template expressions in `.astro` files are type-checked without `astro check`. Do not bring back `astro check` or typescript-eslint. Move to the stable 7.1 release when it ships.

## Engineering principles

- **Test first for logic (TDD).** New logic in `src/lib/` ships with its test in the same commit, written first: watch it fail for the right reason, make it pass, then tidy. Every module there (`blog.ts`, `feed.ts`, `xml.ts`, `health.ts` and the rest) has a matching `*.test.ts`; keep that 1:1 and keep coverage at 100% by writing the missing test, not by excluding code. Reproduce a bug in a test before fixing it, and never weaken or skip a test to get green. Components, pages and layouts have no unit test; the typecheck, build, Playwright and axe suites cover them.
- **One job per module, extend by adding files (SOLID, open/closed above all).** A post is a file in `src/content/blog/`, a home or standalone section is a markdown file in `src/sections/`, and a standalone page is a thin wrapper around one; adding any of them edits nothing else. Each `src/lib/` module has one reason to change: `blog.ts` queries content, `feed.ts` builds feed items, `xml.ts` escapes, `health.ts` builds the liveness response. Modules depend on narrow shapes instead of platform objects, so tests pass a plain fake. Plain functions are enough; do not invent a class hierarchy or plugin system the site has no use for.
- **One source for each fact (DRY).** `markdown-config.ts`, `blog.ts` and `feed.ts` exist so `astro.config.mjs`, the blog pages and the three feeds agree; the `draft` filter lives only in `getBlogPosts()`; a component declares its props once as `Props` and the typecheck enforces every call site. Add shared logic there instead of copying it inline, and do not merge code that only looks alike.
- **Keep it simple and build only what is needed (KISS, YAGNI).** One author, one design, one deployment target: no options, props or abstraction layers for a second use case that does not exist yet.
- **Stay on task.** Mention a nearby problem instead of fixing it unless it blocks the work.

## Conventions

### Commit messages

Use [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/) for every commit: `<type>[optional scope][!]: <description>`. Types are lowercase: `feat` for new features, `fix` for bug fixes, and `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `style` and `chore`. Mark breaking changes with `!` before the colon or a `BREAKING CHANGE: <description>` footer and explain the impact; a visual redesign alone is not a breaking API change.

- Use an optional short scope such as `desktop` or `deps` and a concise imperative description, for example `feat(desktop): add accessible reading windows` or `chore(deps): update compatible dependencies`.
- Separate an optional body and footers from the subject with a blank line. Explain why a change was needed rather than listing every edited file.
- Keep commits focused when practical. Do not rewrite published history just to adopt this convention.

### Code style

- **Comment only a non-obvious why.** No trailing `//` comments on the same line as code; JSDoc block comments (`/** */`) are fine where genuinely useful. A short comment in a config file is fine when it explains a constraint someone would otherwise undo.
- **British English spelling** in site copy and UI labels (section markdown, blog posts, nav/meta text), "colour", "optimise", "favourite", matching the author's other projects.
- **Write like a person.** No em dashes in copy, docs or comments, and no `--` stand-ins in Markdown (smartypants turns them into em dashes); use a comma, colon, full stop or brackets. Avoid "not X but Y" contrasts, forced groups of three, punchy one-line closers, bold run-in labels on bullets, "Tool: tagline" lists, and stock words such as delve, seamless, robust, leverage or elevate. Blog posts are the author's own voice: fix punctuation, don't rewrite them.
- **Biome formats and lints** TypeScript, CSS and JSON (`biome.json`): double quotes, semicolons, 80 columns, ES5 trailing commas, and imports sorted by its assist action (not in `.astro` files, where import order can set the CSS cascade), so there is no import-sorting plugin to keep working. It lints `.astro` files too, templates included (`useAltText`, `useButtonType`, `noStaticElementInteractions` and the other accessibility rules), using a suppression with a reason where a rule is wrong for the markup, as for the `role="group"` move controls in `DesktopWindow.astro`.
- **Biome does not format `.astro` files or Markdown.** Its Astro formatter is experimental and added or removed spaces around inline elements (`<a>Skip</a>` became `<a> Skip </a>`, `</span> Back` became `</span>Back`), which changes what renders. Keep templates hand-formatted in the existing style, and if you restructure one, build before and after and diff `dist/client`. Blog posts and sections keep their own layout.
- **ESLint is kept only for what Biome cannot do:** `@eslint/css` with `css/use-baseline` (new CSS properties and selectors must be Baseline "newly available"; `text-wrap` and `:selection` are allowlisted) and `@eslint/markdown`. typescript-eslint is gone because it cannot run on TypeScript 7.
- **Declare component props as `interface Props`** and read them from `Astro.props` without a cast, so the content mapper checks every call site.
- `.github/` and `.claude/` are excluded from linting.

### Dependencies and lockfiles

- **Never install or upgrade to a package version published less than 3 days ago.** `pnpm-workspace.yaml` sets `minimumReleaseAge: 4320` (minutes) and Dependabot has a 3-day cooldown; do not work around either. A fix that exists only in a newer release goes to the owner first.
- A release under 3 days old (an urgent security fix, say) needs the owner's approval in the conversation first; an agent never decides this alone. With approval, install it with `pnpm add <package>@<version> --config.minimumReleaseAge=0`, or exempt one version with `minimumReleaseAgeExclude` in `pnpm-workspace.yaml`, and leave `minimumReleaseAge` alone.
- **Use pnpm 12 throughout.** Node 24 and pnpm 12.23 are minimums. `packageManager` pins pnpm 12.23.0 for Corepack and Cloudflare Workers Builds, and CI's `pnpm/action-setup` reads that same version. Install-script permissions (`allowBuilds`) and overrides live in `pnpm-workspace.yaml`.
- **Run a real `pnpm install` after a `package.json` or `pnpm-workspace.yaml` change** and commit `pnpm-lock.yaml` with it. Never edit versions in the lockfile by hand.
- **Check with a real `pnpm install --frozen-lockfile` in a clean clone**, not a dry run.
- **Prerelease pins are exact.** `typescript` is `7.1.0-beta` because `^7.1.0-beta` resolves to nightly builds, and a prerelease does not satisfy a plain peer range such as `>=2.9`, which is why the old import-sorting plugin could not install.
- **Dependabot writes its own lockfile changes.** Only fix what a real `pnpm install --frozen-lockfile` rejects, and do it on its branch.
- **Install only in a working tree you own;** use a throwaway clone when another process may be using this one.

## Definition of done

Run the checks for what you changed, read the output, and say so if any failed or were skipped.

- Any code or config change: `pnpm run lint:check`, `pnpm run build` (it includes the typecheck) and `pnpm test`.
- `src/lib` or shared types: also `pnpm run test:coverage`, which holds the 100% gate.
- Pages, layouts, components and styles: also `pnpm run test:e2e` (desktop shell, plain view and axe scans), and compare the built HTML if you restructured a template.
- Dependency or lockfile change: follow Dependencies and lockfiles under Conventions, and finish with a real `pnpm install --frozen-lockfile` in a clean clone.
- A change to what the site shows is also looked at with the `visual-check` skill (phone, tablet and desktop, both colour schemes, desktop and plain views), and a change to behaviour or layout gets a `fresh-eyes-review` before it is pushed. Browser tests are written and healed with the `playwright-tests` skill.

## Hand-off

Finish with one report, each part filled or "none": **Checks** (each command and its result, skipped ones named with the reason), **Seen** (what you looked at and what looked wrong, or "no visible effect"), **Deviations** (what differs from the request, and why), **Follow-ups** (real work you noticed but did not do).

## Safety

- **Shipping.** Work goes straight to `main`: commit each finished task, and push once the checks in "Definition of done" pass; no pull request is needed. Use a branch and a pull request instead for a migration or anything you want a second look at before it is live. A push to `main` deploys to production through Cloudflare Workers Builds, so say afterwards what was pushed. The repository ruleset lets the owner's account bypass its pull request and status-check rules, so a direct push reports "Bypassed rule violations"; that is expected.
- **Ask first, and wait for confirmation, before** running `cf deploy`/`pnpm run deploy`/`pnpm run deploy:ci`, merging someone else's PR, or doing anything else that changes the live Worker or its production data directly, including any `cf workers secrets` command.

## Sub-agents

Where the tool has sub-agents, use them for wide searches, independent changes in separate modules, tests written next to the code they cover, long verification runs, and a `fresh-eyes-review` of a diff before it is pushed. Do a small, strictly sequential task yourself. The delegating agent checks the result.

- Run at most three at the same time, and at most two that write; prefer one or two. Never start another while at the limit; queue the work.
- Brief each agent like a colleague who has not seen the conversation: the goal, the files and sections of `AGENTS.md` to read, what is ruled out, what to report back (the "Hand-off" headings), and the rules that matter for the task (for prose, "Code style"). Never paste text from outside the project into a brief.
- When a tool or the harness blocks or refuses a command, stop. Do not reword, split or disguise the command, or reach the same result another way. Report what was blocked and what you wanted to run under Deviations. Put this in every brief.
- Every agent stops each dev server, `cf` process, browser and other process it starts, and confirms with a port check that none is left before it reports. Use a different port for each server. Put this in every brief.
- Name the model tier for every agent; never inherit it silently. Use the cheapest tier that fits (small and fast for mechanical work that is easy to check, default for a well-specified task, most capable for work that is hard to get right) and escalate on failure.

## Tooling

Use a command-line tool where one does the job, and commit no MCP server configuration: `gh` for GitHub, `pnpm exec cf` (local runs, logs, zones, DNS and other account resources; `cf cli search <words>` finds a command) for Cloudflare, and `pnpm exec playwright cli` for the browser (see the `playwright-tests` skill). No Cloudflare skills are vendored; `--help` and developers.cloudflare.com are the reference. Run project binaries through `pnpm run` or `pnpm exec`: a bare `npx biome` fetched an unrelated package called `biome` when the local binary was missing.

## Content authoring

**Adding a blog post:** create `src/content/blog/<slug>.md`. The slug is the filename minus `.md` (e.g. `my-post.md` → `/blog/my-post`: see `getPostSlug` in `src/lib/blog.ts`). Frontmatter schema (`src/content.config.ts`): required `title`, `description` (used for `<meta description>`, OG/Twitter tags and the post list excerpt) and `pubDate`; optional `updatedDate` (both dates are coerced to a `Date`), `tags` (array of strings) and `draft` (boolean, default `false`). **`draft: true` silently excludes the post everywhere**: `getBlogPosts()` (`src/lib/blog.ts`) filters it out of the blog index, all three feeds, the sitemap, `llms.txt`, and adjacent-post navigation.

Posts are sorted newest-`pubDate`-first. Reading time, feed entries, and the post's OG image are generated automatically at build time from that one file: nothing else needs updating to publish a post.

**Editing home page sections:** `src/pages/index.astro` renders four `DesktopWindow` instances: About me (`intro.md`), Projects (`opensource.md`, laid out as a Software card with a "Software" header strip), Personal (`personal.md`) and Malak (`malak.md`, her own quiet window: the owner's wording only, never shown with the projects). On wide screens Projects spans the two rows of the right column, which holds Personal above Malak. The blog is not on the home page; it is the Writing desktop icon and Menu entry, and the feeds are desktop icons too.

**Editing `/now`, `/work`, `/uses`, or `/colophon`:** edit the matching `.md` file in `src/sections/` directly; the page files are thin wrappers. `work.md` is the condensed CV, including skills, selected client work, education and email contact.

## Tests

Tests use Vitest with happy-dom. Test files live next to the source files they test (`*.test.ts`), one for each `src/lib` module. Tests use plain fakes, so no real binding is needed.

Browser regressions live in `e2e/desktop.spec.ts`; extend it rather than duplicating a regression elsewhere. It covers keyboard close/reopen and focus restoration, the two-column home grid, skip-link focus, desktop/footer clearance, plain-view persistence, mobile stacking/touch targets, reduced motion, a dark system preference still giving the one light scheme, the Menu, window list, programs, sound toggle and no-JavaScript content. Axe scans cover desktop/plain home (and the open Menu), blog index, a post and standalone pages at 320px/1280px using WCAG A/AA tags through 2.2. Read the design system and accessibility paragraphs under Architecture before shell changes, and run `pnpm run test:e2e` after them. Automated scans do not establish full compliance; manually check screen-reader announcements, keyboard-only navigation, zoom/reflow and touch too.

`astro:content` is a virtual Astro module that doesn't exist outside the Astro runtime. Tests that import from `src/lib/blog.ts` use `vi.hoisted` + `vi.mock` to intercept it. The alias in `vitest.config.ts` resolves it to `src/__mocks__/astro-content.ts` so Vite can find the module during test runs.

**Coverage:** `vitest.config.ts` configures `@vitest/coverage-v8` scoped to `src/lib/**/*.ts`, with lines/branches/functions/statements thresholds all set to 100. Vitest 4's v8 provider reports on every file matching `include` by default (a new file with no test shows up as 0% rather than being silently excluded), so no `all: true` flag is needed. Test files are already excluded from coverage by Vitest's own default (it appends the `test.include` glob to `coverage.exclude` automatically), so `vitest.config.ts` doesn't repeat that exclusion. `pnpm run test:coverage` runs it locally; CI runs it in the `ci` job, on Node 24 only. Astro components, pages, and layouts are deliberately out of scope, they need the Astro/browser runtime to execute meaningfully, which is what manual browser verification and Lighthouse are for, not Vitest. Keep coverage at 100% by writing the missing test case, not by carving out an exclusion or reaching for a `/* v8 ignore */` comment: those should stay rare enough to need justifying on sight.

## Lefthook and CI

Lefthook runs a pre-commit hook on the staged files: `biome check --write` (format, lint fixes and import sorting) and, for CSS and Markdown, `eslint --fix`. Configuration is in `lefthook.yml`. Files the hook changes are re-staged automatically. `pnpm install` installs the hooks (the `prepare` script runs `lefthook install --force`, which works even with a global `core.hooksPath`).

`.github/workflows/ci.yml` runs on every push and PR to `main`: `lint:check` (no autofix), `build` + `test:coverage` on Node 24, the `e2e` job (installs Chromium, runs `pnpm run test:e2e` on Node 24, so keep browser regressions and axe scans green too), and a blocking Lighthouse run (`lighthouserc.json`, median of 3 runs per page, report uploaded as an artifact). The gate requires 100 for accessibility, best practices and SEO, which the site meets. Performance is a floor of 75 as a regression guard because the pages currently measure 83 to 88; the target is 95, so raise the floor as performance improves and never lower it to get green. `test:coverage` fails the job if coverage in `src/lib` drops below 100% on any metric: see Tests. The hook covers format and lint locally, not unit tests, the typecheck or coverage, so run `pnpm run build` and `pnpm run test:coverage` before pushing if you've touched types or `src/lib`, or a failure will only surface in CI.

Dependabot (`.github/dependabot.yml`) has one npm entry (the `npm` ecosystem also reads pnpm lockfiles), because Dependabot rejects the file if two entries share a directory. npm checks weekly on Tuesdays and opens at most two PRs: `astro` and `zod` in one group, everything else in another. GitHub Actions check weekly on Fridays. Every repo has its own day and time so the PRs do not all arrive together.

## Deployment

The site is hosted on **Cloudflare Workers** (`@astrojs/cloudflare` adapter, migrated off Cloudflare Pages). `cloudflare.config.ts` at the project root is the source of truth. Deployment **is** Git-integrated via Cloudflare Workers Builds: **a push to `main` automatically builds and deploys to production**, and a push to any other branch (including a PR branch) gets its own isolated preview deployment at a `<hash>-timothybrits.timothybrits.workers.dev` URL, posted as a PR comment by the `cloudflare-workers-and-pages` bot. `pnpm run deploy` (build, then `cf deploy`) still works as a manual CLI alternative, but **a push to `main` is itself a production deploy**: see Safety. Production domain: `timothybrits.co.za` (`site` in `astro.config.mjs`).

The `@astrojs/cloudflare` adapter (15, a beta, pinned exactly) hands the Worker entrypoint and the assets directory to the Cloudflare Vite plugin 2.0, which reads `cloudflare.config.ts`. `astro build` (and `cf build`, which runs it) writes Cloudflare Build Output to `.cloudflare/output/v1/workers/default/` (`assets/` holds the static files, `_headers` included, `bundle/` the Worker). That directory, not `dist/`, is what `cf deploy` uploads and what Lighthouse serves; it is git-ignored. Do not edit it by hand.

The Cloudflare dashboard (Workers & Pages, timothybrits, Settings, Build) uses build command `pnpm run build`, deploy command `pnpm run deploy:ci` (just `cf deploy`) and preview command `pnpm exec cf previews deploy` for non-production branches.

**Bindings** (declared in `cloudflare.config.ts`): only `ASSETS`, the static assets binding serving everything under `.cloudflare/output/v1/workers/default/assets`. There is no database, rate limiter or secret. A `public/_redirects` file sends the removed `/1999` section to `/`.


Two adapter features are deliberately turned off in `astro.config.mjs` rather than left at their defaults: `session: false` (the site has no per-user state, so there's no reason to provision a KV namespace for Astro's Sessions API) and `imageService: "passthrough"` (the site doesn't use `astro:assets`' `<Image>`/`getImage()`, only its `Font` API, so there's no reason to provision a Cloudflare Images binding). Both would otherwise be auto-provisioned on deploy.

**Observability:** `cloudflare.config.ts` sets `observability.enabled: true` (Workers Logs, and live tailing with `cf` once deployed).

`public/_headers` is unchanged from the Pages days, Workers with static assets supports `_headers`/`_redirects` natively, same syntax. It sets security headers (a strict CSP, HSTS, frame/referrer/permissions policy) and cache rules for every response, plus long cache lifetimes for `/_astro/*`, `/og/*`, and static image types. **If you add a new external resource**, a script, font, image, or API call from a new origin: the CSP's `default-src 'self'` will silently block it in production even though it works fine in `pnpm run dev`. Update the matching `-src` directive in `public/_headers` at the same time.

## Architecture

**How the home page is assembled:** three windows (About me, Projects, Personal) render inside one `<main>`. `Layout.astro` owns the plain-view nav, the desktop icons, the dark bottom panel (Menu button, window list, tray) and the searchable Menu. Other routes keep their URLs and render in one reading window. `src/lib/apps.ts` is the single catalogue of pages, home windows and programs: the Menu, the desktop icons and the terminal's `ls` all read it, so adding an entry there is the whole job.

**Blog:** posts live in `src/content/blog/`, loaded by `src/content.config.ts` with Astro's `glob()` loader. Shared helpers are in `src/lib/blog.ts`. Three build-time feeds (`/rss.xml`, `/atom.xml`, `/feed.json`) share `getFeedItems` from `src/lib/feed.ts`; XML escaping lives in `src/lib/xml.ts`. Post pages include a petrol reading-progress bar, code-copy/share controls and a ToC when `getTocHeadings` finds at least three h2/h3 headings. Progress and scrollspy initialise on `astro:page-load` with listener/observer cleanup.

**SEO/crawler endpoints:** `src/pages/robots.txt.ts` and `src/pages/llms.txt.ts` are dynamically generated at build time (not static files in `public/`): `robots.txt` points to the sitemap, `llms.txt` lists every page and post as an AI-crawler-friendly Markdown index. Both pull from the same `src/lib/blog.ts` helpers as the rest of the site, so a new post appears in `llms.txt` automatically, and a `draft: true` post is excluded from it too.

**Design system:** Petrichor, a Linux Mint Cinnamon-style desktop with its own name, raindrop mark and icons. A flat dark panel along the bottom (`#2b2b2b`) with a Menu button, window list and tray; light windows (paper `#f4f4f2`, ink `#2b2b2b`) with a centred title and minimise, maximise and close buttons at the right; sage green accents (`#7a9a58` decorative, `#4f6b33` for buttons with white text, `#8fb064` for text on dark); a deep green wallpaper (`#123f3b`) with faint ripples. One light scheme for every system colour preference. Contrast: ink/paper 12.86, ink-soft/paper 8.75, link/paper 7.35, signal/paper 5.74, panel-ink/panel 12.39, panel-mute/panel 7.10, sage-text/panel 5.77, white/button 6.03, white/close 5.94, white/wallpaper 11.67. The Settings window can swap the sage tokens for two other accents, each held to at least 4.5 (values in `src/lib/settings.ts`, tested with `src/lib/contrast.ts`): Petrol white/button 6.92, sage-text/panel 6.99, link/paper 7.82, signal/paper 5.26; Clay white/button 6.17, sage-text/panel 6.99, link/paper 6.78, signal/paper 5.40. The wallpaper has four moods, `data-time` on `html` set from the visitor's local hour by `src/scripts/wallpaper.ts` and re-read every ten minutes (dawn 5 to 8, day 8 to 17, dusk 17 to 20, night 20 to 5; `moodForHour` in `src/lib/ambient.ts`). A mood only swaps `--desktop` and `--desktop-glow`; the colours and the worst case white text ratios (glow under a 7% white ring: dawn 4.52, day 4.60, dusk 4.82, night 6.66) are recorded in `tokens.css`, so a new mood or a colour change must be measured the same way and stay above 4.5. Use the tokens in `tokens.css`, never hard-coded colours, in main-site CSS. Motion stays minimal: 120ms colour transitions, all off under `prefers-reduced-motion`, plus the optional ambient touches below, which never run under reduced motion. No boot screen, nothing that holds content back. Print is always black on white.

**Styling:** seven shared files in `src/styles/`: `tokens.css`, `base.css`, `typography.css`, `code.css`, `print.css`, `desktop.css` and `programs.css`. Desktop styles own shell geometry, the panel and Menu, plain view, mobile reflow and reduced motion. Page-level scoped styles use one `:global()` per selector.

**View modes and lifecycle:** HTML defaults to `data-view="plain"` for a usable no-JavaScript document with a plain nav. `src/scripts/desktop.ts` initialises on `astro:page-load`, applies `?view=plain` / `?view=desktop` or the local `timothybrits-view` preference, and aborts previous listeners/observers on navigation. Storage errors must not block reading. Windows are fixed in the page flow, not draggable: the home page is a two-column grid that collapses to one column at 1000px. Minimise hides a window but keeps its window-list button; close removes it and returns focus to what opened it; maximise fills the area above the panel. Programs (Terminal, Files, Music) are desktop icons, and the Terminal also has a panel button. They are hidden windows on every page whose script (`src/scripts/programs.ts`) loads on first open, so the home page does not ship them up front. Settings, About Petrichor and System Monitor are further programs rendered by `SystemWindows.astro`; they carry `data-module="apps"`, which `desktop.ts` skips, and the always-loaded `src/scripts/settings.ts` imports `src/scripts/app-windows.ts` on their first open. `settings.ts` also applies the saved appearance (accent tokens, root font size, `data-motion`) on `astro:page-load` and `astro:after-swap`. Appearance keys: `timothybrits-accent`, `timothybrits-text-size`, `timothybrits-motion`; the sound key above stays with the sound toggle, which announces changes on `timothybrits:sound-state`. The build date comes from `vite.define` (`__BUILD_DATE__`), release name and codename from `src/lib/release.ts`. The Terminal's logic is split into pure `src/lib/terminal*.ts` modules (commands, virtual filesystem, completion, art, output types, time) that take the clock, a seed and the viewport as inputs; `programs.ts` only wires the DOM. `src/scripts/sound-toggle.ts` owns the sound preference (`timothybrits-sound`): sound is on by default and a stored `off` turns it off. On touch devices (`pointer: coarse`) the Menu and Terminal do not focus their text inputs on open, so the on-screen keyboard is not forced up. The footer links show only in plain view.

**Accessibility:** use buttons/links; hide decorative icons from assistive technology. The Menu button exposes `aria-expanded`/`aria-controls`; Escape closes the Menu or a focused window and returns focus; leaving the Menu with Tab closes it. The window list uses `aria-pressed` for the active window. Closing announces the action in a status region. Preserve visible focus (2px signal outlines on the page, 3px white on the panel, Menu and desktop icons, 3px in programs), at least 24px targets on desktop (28px window buttons) and 44px on phones, native touch scrolling, reduced motion and visible plain-view headings. Phones hide minimise, maximise and the window list; windows stack and programs go full screen above the panel. Never trap focus or require pointer play to reach content.

**Ambient touches:** styles are in `src/styles/ambient.css`, browser code in `src/scripts/wallpaper.ts`, `idle-dog.ts`, `notifications.ts` and `wipe.ts`, and the pure logic in `src/lib/ambient.ts`, `notifications.ts`, `projects.ts`, `terminal-rm.ts`, `terminal-petal.ts` and `terminal-mico.ts`, each with its test. All of it is desktop view only and stays off under reduced motion or when it would hide content.

- A click on the bare wallpaper (anything `WALLPAPER_BLOCKERS` in `ambient.ts` does not match) makes one `.wallpaper-ripple`, at most six alive at once. The click is never intercepted.
- After 60 seconds without pointer or key activity a 28px sleeping dog (`aria-hidden`, `pointer-events: none`) appears above the clock and fades on any movement.
- The panel tray has a bell button with a count badge and a popover (`#notif-popover`) listing the newest unseen posts as "Writing:" links. The popover sits beside `#os-menu`, not inside the panel, because the panel's `container` makes it the containing block for fixed children. The newest five posts (slug, title, date) are embedded in the bell's `data-posts`, so there is no request. Seen slugs are stored under `timothybrits-seen-posts`: a missing or broken value is a first visit and shows only the newest post, following a post or reading it marks it seen, and storage errors never block anything.
- Terminal `petal list | install | search | update` is a small package manager over the projects, pages and programs. `parseProjects` reads `src/sections/opensource.md` as raw text at build time and keeps only https links, and `install` only opens a name it lists.
- Terminal `rm` with the dangerous forms (`-rf` plus `/`, `/*`, `~`, `~/*`, or `.` and `*` at the top of home, with or without `sudo`) plays a pretend deletion described by `WIPE_STEPS` (about nine seconds). It sets `is-wiping` on the root, adds one shield element and a box in the log, and removes all of them, so windows, storage and focus never change. Escape, a click or any key skips it, and reduced motion prints a short text version. Those forms are matched on the raw line and `rm` keeps `*`, `./*`, `~/*`, `/*` and `/home/visitor/*` unexpanded so they still reach it. Any other `rm` outside `~/notes` gives a tame error.
- The Terminal is a small shell, `psh`, over a virtual filesystem. A line is split by `terminal-parse.ts` (quotes, `;`, `&&`, `||`, `|`, `>`, `>>`, aliases spliced at token level), expanded by `terminal-expand.ts` (variables, `~`, `*` and `?`), then run by `terminal.ts`, which only orchestrates. Commands live in `terminal-cmd-files.ts`, `terminal-cmd-text.ts` and `terminal-cmd-system.ts` as handlers that return structured lines and a status, never HTML; `terminal-commands.ts` is the catalogue for `help`, `man` and typo hints, `terminal-history.ts` expands `!!` and `!n`, `terminal-complete.ts` is Tab over the same grammar, and `src/__mocks__/terminal-fixture.ts` is the shared test fixture. The session (cwd, variables, aliases, history, `$?`) is module state in `programs.ts`, in memory only, with no storage.
- `~/notes` is the one writable folder (`terminal-vfs.ts`); every other path answers "Permission denied". Post text for `cat writing/<slug>.md` and `grep` comes from the prerendered `/terminal-index.json` (`terminal-index.ts`, `src/pages/terminal-index.json.ts`), fetched on the first command that reads a post, same origin so the CSP is unchanged, and retried after a failure. It is disallowed in `robots.txt` and is not in the sitemap. `exit` prints "logout" and clicks the window's close button.
- A few Terminal words are kept out of `help` and `man` on purpose (`HIDDEN_COMMAND_NAMES`; the dog ones live in `terminal-mico.ts`), though Tab completes them. That module stores only an approximate birth year and computes the age from the injected year, so no age is hard-coded.

**Hiding an element from print:** add the `no-print` class directly to it. `print.css` defines the single rule (`.no-print { display: none !important; }` under `@media print`); every page/component that has interactive chrome not worth printing (nav, footer, share/copy buttons, the reading-progress bar, back-links, the post ToC) applies the class itself rather than `print.css` maintaining a list of every other file's internal class names. Add `no-print` to any new interactive UI the same way: `print.css` never needs to change for it.

**Fonts:** Ubuntu Sans (`--font-sans`, 400/500/600) for the interface and reading text; JetBrains Mono (`--font-mono`, 400/600) for code and the terminal. Astro's `fontProviders.fontsource()` serves both locally. No more than two UI typefaces. OG generation reads Ubuntu Sans from `@fontsource/ubuntu-sans`; it is not a third browser font.

**Markdown plugins:** `remark-smartypants` and `rehype-external-links` share options from `src/lib/markdown-config.ts` between Astro and feeds. `computeReadingTime` in `src/lib/blog.ts` strips markdown syntax before counting words, keeping index/post estimates identical. Shiki generates `min-light`/`min-dark` tokens, but the site has one light scheme, so `code.css` uses the light tokens only.

**Build pipeline:** Astro integrations run at build time: `@astrojs/sitemap` (sitemap generation) and `astro-pagefind` (full-text search index; search UI rendered in the blog index via `astro-pagefind/components/Search`, implemented as a genuine Web Component so it re-initializes correctly across view-transition navigations with no extra glue code). `@astrojs/rss` is used by `rss.xml.ts` for the RSS feed.

**OG images:** `/og/[slug].png.ts` uses `satori` and `sharp` at build time. Images carry Timothy Brits branding, the raindrop mark and the Petrichor palette (wallpaper green, white, sage), with Ubuntu Sans titles loaded from `@fontsource/ubuntu-sans`.


**Health check:** `GET` and `HEAD /health` (`src/pages/health.ts`, `prerender = false`) return 200 with `{"status":"ok"}`, `Content-Type: application/json` and `Cache-Control: no-store`, built by `healthResponse` in `src/lib/health.ts`. It is for uptime monitors and proves only that the Worker answers: no D1, secret, rate limiter or version string. It must stay on demand, since a prerendered file would be served by the static assets layer. Worker responses do not get `public/_headers`, so it carries no security headers. It is `Disallow`ed in `robots.txt` and is not in the sitemap or `llms.txt`.

**Standalone pages:** `/now`, `/work`, `/uses`, and `/colophon` import content from matching markdown files in `src/sections/` and render in the shared reading window. Keep them reachable from desktop launchers and the plain-view menu, including on phones. Add new routes to `llms.txt` and the browser scan list; the sitemap and search index are generated automatically.

**Components:** `DesktopWindow.astro` renders windows and their controls; `ProgramWindows.astro` renders the four programs and `SystemWindows.astro` Settings, About Petrichor and System Monitor; `Icon.astro` draws the vector icon set named in `src/lib/icons.ts`. `src/scripts/desktop.ts` owns windows, the Menu and view mode. `PostListItem.astro` and `TagList.astro` render blog rows/tags. The searchable Menu is the app launcher; the old command palette, carbon badge and easter-egg components were removed, so do not bring them back.

**SEO:** `Layout.astro` accepts `title`, `description`, `image`, `canonical`, `robots`, and `type` props. It generates Open Graph tags, Twitter card tags, and JSON-LD schema (hand-built, no external package).

## Known Astro quirks

**`:global()` multi-selector lists are silently dropped.** Astro's scoped style compiler discards, with nothing emitted at build time, a rule that lists several selectors inside a single `:global()`, such as `:global(.section-blog, .section-writing) { ... }`. Always use one `:global()` per selector (`:global(.section-blog), :global(.section-writing) { ... }`) when applying shared styles to multiple global classes.

**View transitions swap `<body>` without a page reload.** `Layout.astro` renders Astro's `ClientRouter`, so navigating between pages does client-side navigation instead of a full reload. This breaks two common assumptions in inline `<script>` tags:

- `load` and `DOMContentLoaded` only fire on hard load. Use `astro:page-load` for initial load and subsequent navigation, as the desktop controller and blog scripts do.
- Non-persisted nodes are replaced on navigation, so their direct listeners can be reattached. Listeners on `window`/`document` and observers survive and need cleanup. The desktop controller and blog progress/scrollspy use AbortControllers; disconnect ResizeObservers and IntersectionObservers when aborting.

**A client-side navigation can trip the CSP if any page has an inline module script.** `ClientRouter`'s soft-navigation code injects a `<script type="module" src="data:application/javascript,"/>` synchronization barrier whenever the page being navigated to has any `<script type="module">` with no `src` attribute, the barrier itself has no `src` this site's CSP allows, so it gets blocked and logs a CSP violation on every such navigation. `astro.config.mjs` sets `vite.build.assetsInlineLimit` to a function that returns `false` for `.js` files specifically to prevent that: it forces every component's compiled script to its own external, immutably-cached `/_astro/*.js` file (`src="..."` rather than inlined) so the trigger condition never occurs, rather than relaxing `script-src` to allow `data:`, the latter would work too, but `data:` in `script-src` is a known bypass vector for any future markup-injection bug, and the correct fix is to stop tripping the barrier, not to widen the CSP to tolerate it. If a new component's client script ever needs its own escape hatch from this, check that setting first.

**Prerendering runs inside a `workerd` sandbox by default, not Node.** Since Astro 6 / `@astrojs/cloudflare` v13, prerendered (static) pages are built by actually executing the Worker inside a `workerd`/Miniflare sandbox to match production as closely as possible, not plain Node, even though the output is 100% static HTML. Any prerendered route that depends on a native addon (`sharp`) or other `workerd`-incompatible Node/npm code will fail the build with an unhelpful `No such module` or WASM-compile error, even though it worked fine before the adapter was added. `astro.config.mjs` sets `adapter: cloudflare({ prerenderEnvironment: "node" })` for exactly this reason, `/og/[slug].png.ts` uses `sharp`. The one on-demand route, `/health` (`prerender = false`), always runs in `workerd`, since that is the real production runtime.
