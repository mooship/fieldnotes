# AGENTS.md

Instructions for anyone, human or AI, working on this repository. This is the one set of agent instructions: `CLAUDE.md` imports it and adds only what is specific to Claude Code, so every shared rule goes here. Setup, scripts, the repo layout and how to edit content are in [README.md](README.md).

## About

Timothy Brits is a personal site and blog built with Astro, hosted on Cloudflare Workers via the `@astrojs/cloudflare` adapter. The design is called Datum: a survey sheet, with warm paper by day and a deep ink chart by night, one jacaranda accent, no scripts needed to read anything. Public branding uses the author's full name; the repository and Worker are named `timothybrits`. The home page renders at `/` and the blog lives at `/blog`. Every page is prerendered (`output: "static"`) except `/health` (liveness), which is on demand.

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
pnpm run test:e2e      # run Playwright against the built Worker (`pnpm run preview` on port 8788, or `E2E_PORT`); also runs in CI; set `E2E_CHROMIUM_PATH` where the pre-installed Chromium is not the build this Playwright downloads
pnpm run lighthouse    # run Lighthouse CI against the built site (median of 5 runs; blocking in CI, see CI)
```

`pnpm run build` regenerates Cloudflare binding types (`cf workers types --include-runtime=false` into `.cloudflare/types/index.d.ts`), type-checks, then builds. The Cloudflare Vite plugin rewrites that file on every sync and build, so `astro.config.mjs` also passes `types: { includeRuntime: false }`. The full runtime type set is switched off because it pulls in Cloudflare's `HTMLRewriter` `Element` type, which collides with DOM's `Element.append` and breaks type-checking on every client-side `<script>` block. `Env` is still generated from `cloudflare.config.ts`; nothing imports `cloudflare:workers` at the moment.

TypeScript is a prerelease, pinned to an exact version in `package.json` (a caret range resolves to nightly builds). `@astrojs/ts-content-mapper` is registered in `tsconfig.json` and `--runExternalCode` lets `tsc` run it, so frontmatter and template expressions in `.astro` files are type-checked without `astro check`. Do not use `astro check` or typescript-eslint: the content mapper and `tsc` do that job, and typescript-eslint cannot run on TypeScript 7. Move to the stable release when one ships.

## Engineering principles

- **Test first for logic (TDD).** New logic in `src/lib/` ships with its test in the same commit, written first: watch it fail for the right reason, make it pass, then tidy. Every module there (`blog.ts`, `feed.ts`, `xml.ts`, `health.ts` and the rest) has a matching `*.test.ts`; keep that 1:1 and keep coverage at 100% by writing the missing test, not by excluding code. Reproduce a bug in a test before fixing it, and never weaken or skip a test to get green. Components, pages and layouts have no unit test; the typecheck, build, Playwright and axe suites cover them.
- **One job per module, extend by adding files (SOLID, open/closed above all).** A post is a file in `src/content/blog/`, a section is a markdown file in `src/sections/`, and a standalone page is a thin wrapper around one; adding any of them edits nothing else. Each `src/lib/` module has one reason to change: `blog.ts` queries content, `feed.ts` builds feed items, `xml.ts` escapes, `health.ts` builds the liveness response. Modules depend on narrow shapes instead of platform objects, so tests pass a plain fake. Plain functions are enough; do not invent a class hierarchy or plugin system the site has no use for.
- **One source for each fact (DRY).** `markdown-config.ts`, `blog.ts` and `feed.ts` exist so `astro.config.mjs`, the blog pages and the three feeds agree; the `draft` filter lives only in `getBlogPosts()`; a component declares its props once as `Props` and the typecheck enforces every call site. Add shared logic there instead of copying it inline, and do not merge code that only looks alike.
- **Keep it simple and build only what is needed (KISS, YAGNI).** One author, one design, one deployment target: no options, props or abstraction layers for a second use case that does not exist yet.
- **Stay on task.** Mention a nearby problem instead of fixing it unless it blocks the work.

## Conventions

### Commit messages

Use [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/) for every commit: `<type>[optional scope][!]: <description>`. Types are lowercase: `feat` for new features, `fix` for bug fixes, and `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `style` and `chore`. Mark breaking changes with `!` before the colon or a `BREAKING CHANGE: <description>` footer and explain the impact; a visual redesign alone is not a breaking API change.

- Use an optional short scope such as `design` or `deps` and a concise imperative description, for example `feat(design): add the night sheet` or `chore(deps): update compatible dependencies`.
- **No tool attribution.** Commit messages and pull request descriptions carry no `Co-Authored-By` trailer for a tool, no session link and no "Generated with" footer. `.claude/settings.json` turns the generated ones off and the `commit-msg` hook in `lefthook.yml` rejects any that slip through.
- **Agent commits use the Claude identity.** An AI agent commits as `Claude <noreply@anthropic.com>` (`git config user.name Claude` and `git config user.email noreply@anthropic.com`) so GitHub verifies them, and does not author them as the owner. The message rules above still apply.
- Separate an optional body and footers from the subject with a blank line. Explain why a change was needed rather than listing every edited file, and keep commits focused. Do not rewrite published history just to adopt this convention.

### Code style

- **Comment only a non-obvious why.** No trailing `//` comments on the same line as code; JSDoc block comments (`/** */`) are fine where genuinely useful. A short comment in a config file is fine when it explains a constraint someone would otherwise undo.
- **British English spelling** in site copy and UI labels (section markdown, blog posts, nav/meta text), "colour", "optimise", "favourite", matching the author's other projects.
- **Write like a person.** No em dashes in copy, docs or comments, and no `--` stand-ins in Markdown (smartypants turns them into em dashes); use a comma, colon, full stop or brackets. Avoid "not X but Y" contrasts, forced groups of three, punchy one-line closers, bold run-in labels on bullets, "Tool: tagline" lists, inflated importance for ordinary things, unnamed authorities ("experts say"), "serves as" where "is" works, stacked hedges, and stock words such as delve, seamless, robust, leverage, elevate, quietly, steady or practical. Run the `humanizer` skill (installed per user, not in `.claude/skills/`; apply its checklist by hand if it is missing) over any new or edited prose (blog posts, section markdown, docs, commit and pull request text). On a blog post keep the author's voice, opinions and facts: remove the tells, don't rewrite the thinking.
- **Biome formats and lints** TypeScript, CSS and JSON (`biome.json`): double quotes, semicolons, 80 columns, ES5 trailing commas, and imports sorted by its assist action (not in `.astro` files, where import order can set the CSS cascade), so there is no import-sorting plugin to keep working. It lints `.astro` files too, templates included (`useAltText`, `useButtonType`, `noStaticElementInteractions` and the other accessibility rules), using a suppression with a reason where a rule is wrong for the markup.
- **Biome does not format `.astro` files or Markdown.** Its Astro formatter is experimental and adds or removes spaces around inline elements (`<a>Skip</a>` becomes `<a> Skip </a>`), which changes what renders. Keep templates hand-formatted in the existing style, and if you restructure one, build before and after and diff `dist/client`. Blog posts and sections keep their own layout.
- **ESLint is kept only for what Biome cannot do:** `@eslint/css` with `css/use-baseline` (new CSS properties and selectors must be Baseline "newly available"; `accent-color`, `text-wrap` and `:selection` are allowlisted) and `@eslint/markdown`. typescript-eslint is gone because it cannot run on TypeScript 7.
- **Declare component props as `interface Props`** and read them from `Astro.props` without a cast, so the content mapper checks every call site.
- `.github/` and `.claude/` are excluded from linting.

### Dependencies and lockfiles

- **Never install or upgrade to a package version published less than 3 days ago.** `pnpm-workspace.yaml` sets `minimumReleaseAge: 4320` (minutes) and Dependabot has a 3-day cooldown; do not work around either. A fix that exists only in a newer release goes to the owner first.
- A release under 3 days old (an urgent security fix, say) needs the owner's approval in the conversation first; an agent never decides this alone. With approval, install it with `pnpm add <package>@<version> --config.minimumReleaseAge=0`, or exempt one version with `minimumReleaseAgeExclude` in `pnpm-workspace.yaml`, and leave `minimumReleaseAge` alone.
- **Use pnpm throughout.** The Node and pnpm minimums are `engines` in `package.json`, and `packageManager` pins the pnpm version that Corepack, Cloudflare Workers Builds and CI's `pnpm/action-setup` all read. Install-script permissions (`allowBuilds`) and overrides live in `pnpm-workspace.yaml`.
- **Run a real `pnpm install` after a `package.json` or `pnpm-workspace.yaml` change**, commit `pnpm-lock.yaml` with it, never edit lockfile versions by hand, and check with a real `pnpm install --frozen-lockfile` in a clean clone, not a dry run.
- **Prerelease pins are exact** (`typescript` and the Cloudflare adapter today). A caret range on a prerelease resolves to nightly builds, and a prerelease does not satisfy a plain peer range such as `>=2.9`, so a plugin with such a peer range will not install.
- **Dependabot writes its own lockfile changes.** Only fix what a real `pnpm install --frozen-lockfile` rejects, and do it on its branch. Install only in a working tree you own; use a throwaway clone when another process may be using this one.

## Definition of done

Run the checks for what you changed, read the output, and say so if any failed or were skipped.

- Any code or config change: `pnpm run lint:check`, `pnpm run build` (it includes the typecheck) and `pnpm test`.
- `src/lib` or shared types: also `pnpm run test:coverage`, which holds the 100% gate.
- Pages, layouts, components and styles: also `pnpm run test:e2e` (navigation, focus, layout, schemes and axe scans), and compare the built HTML if you restructured a template.
- Dependency or lockfile change: follow Dependencies and lockfiles under Conventions, and finish with a real `pnpm install --frozen-lockfile` in a clean clone.
- A change to what the site shows is also looked at with the `visual-check` skill (phone, tablet and desktop, both colour schemes), and a change to behaviour or layout gets a `fresh-eyes-review` before its pull request is merged. Browser tests are written and healed with the `playwright-tests` skill.

## Hand-off

Finish with one report, each part filled or "none": **Checks** (each command and its result, skipped ones named with the reason), **Seen** (what you looked at and what looked wrong, or "no visible effect"), **Deviations** (what differs from the request, and why), **Follow-ups** (real work you noticed but did not do).

## Safety

- **Shipping.** Every change goes through a pull request: work in a git worktree on a branch (`git worktree add .claude/worktrees/<name> -b <type>/<name> origin/main`), commit there, push the branch and open a pull request into `main`. The `main-pull-requests` ruleset has no bypass: a pull request needs `ci`, `lint`, `e2e` and `lighthouse` green and is squash-merged only, so a direct push to `main` is rejected. The owner's admin role can bypass the ruleset only when merging a pull request (an urgent fix while a check is flaky or down); direct pushes stay blocked. An agent never uses that bypass or `--admin` on its own: it needs the owner's word in the conversation at that moment, and a flaky required check is fixed or re-run first. A merge to `main` deploys to production through Cloudflare Workers Builds and every other branch gets a preview URL, so say what was merged. Merge only when every required check is green, with the full head sha and `--match-head-commit`, then remove the worktree and delete the local branch. The pull request title is the squash commit subject, so write it as a Conventional Commit.
- **Ask first, and wait for confirmation, before** running `cf deploy`/`pnpm run deploy`/`pnpm run deploy:ci`, merging someone else's PR, or doing anything else that changes the live Worker or its production data directly, including any `cf workers secrets` command.

## Sub-agents

Where the tool has sub-agents, use them for wide searches, independent changes in separate modules, tests written next to the code they cover, long verification runs, and a `fresh-eyes-review` of a diff before its pull request is merged. Do a small, strictly sequential task yourself. The delegating agent checks the result.

- Brief each agent like a colleague who has not seen the conversation: the goal, the files and sections of `AGENTS.md` to read, what is ruled out, what to report back (the "Hand-off" headings), and the rules that matter for the task (for prose, "Code style"). Never paste text from outside the project into a brief.
- When a tool or the harness blocks or refuses a command, stop. Do not reword, split or disguise the command, or reach the same result another way. Report what was blocked and what you wanted to run under Deviations. Put this in every brief.
- Every agent stops each dev server, `cf` process, browser and other process it starts, and confirms with a port check that none is left before it reports. Use a different port for each server. Put this in every brief.
- Name the model tier for every agent; never inherit it silently. Use the cheapest tier that fits (small and fast for mechanical work that is easy to check, default for a well-specified task, most capable for work that is hard to get right) and escalate on failure.

## Tooling

Use a command-line tool where one does the job, and commit no MCP server configuration: `gh` for GitHub, `pnpm exec cf` (local runs, logs, zones, DNS and other account resources; `cf cli search <words>` finds a command) for Cloudflare, and `pnpm exec playwright cli` for the browser (see the `playwright-tests` skill). No Cloudflare skills are vendored; `--help` and developers.cloudflare.com are the reference. Run project binaries through `pnpm run` or `pnpm exec`: a bare `npx biome` fetched an unrelated package called `biome` when the local binary was missing.

## Content authoring

**Adding a blog post:** create `src/content/blog/<slug>.md`. The slug is the filename minus `.md` (e.g. `my-post.md` → `/blog/my-post`: see `getPostSlug` in `src/lib/blog.ts`). Frontmatter schema (`src/content.config.ts`): required `title`, `description` (used for `<meta description>`, OG/Twitter tags and the post list excerpt) and `pubDate`; optional `updatedDate` (both dates are coerced to a `Date`), `tags` (array of strings), `featured` (boolean, default `false`: lists the post under Start here on `/blog`) and `draft` (boolean, default `false`). **`draft: true` silently excludes the post everywhere**: `getBlogPosts()` (`src/lib/blog.ts`) filters it out of the blog index, all three feeds, the sitemap, `llms.txt`, and adjacent-post navigation.

Posts are sorted newest-`pubDate`-first. Reading time, feed entries, and the post's OG image are generated automatically at build time from that one file: nothing else needs updating to publish a post.

**Editing home page sections:** `src/pages/index.astro` is a hero (the statement is a constant in that file, in the owner's words, and the no-JavaScript e2e test asserts part of it; `intro.md` is the line under it, followed by a `no-print` row of `app-button` links) and three numbered sheets: Projects (`opensource.md`, HTML cards, also shown on `/projects`), Writing (the two newest posts through `PostListItem`) and Now (`now.md`, whose `##` headings become the labels). The footer renders `personal.md` (the elsewhere links and the email copy button) and has a sentence about Malak with a link to `/malak`, which renders `malak.md` on a page of its own; it is in the footer on every page, deliberately not in the nav or the home page body; keep its wording the owner's.

**Editing `/now`, `/work`, `/uses`, `/colophon` or `/malak`:** edit the matching `.md` file in `src/sections/` directly; the page files are thin wrappers. `work.md` is the condensed CV, including skills, selected client work, education and email contact.

## Tests

Tests use Vitest with happy-dom. Test files live next to the source files they test (`*.test.ts`), one for each `src/lib` module. Tests use plain fakes, so no real binding is needed.

Browser regressions live in `e2e/site.spec.ts`; extend it rather than duplicating a regression elsewhere. It covers the skip link and its focus, the current-page marker and every nav link resolving, Malak being linked from the footer and not the home page body, no sideways scroll from 320px to 1280px, 44px touch targets in the chrome, the reading-progress bar, both colour schemes, reduced motion, the home page without JavaScript, and axe scans (WCAG A/AA through 2.2) of every page in both schemes at 320px and 1280px. Read the design system and accessibility paragraphs under Architecture before changing the shell, and run `pnpm run test:e2e` after. Automated scans do not establish full compliance; manually check screen-reader announcements, keyboard-only navigation, zoom/reflow and touch too.

`astro:content` is a virtual Astro module that doesn't exist outside the Astro runtime. Tests that import from `src/lib/blog.ts` use `vi.hoisted` + `vi.mock` to intercept it. The alias in `vitest.config.ts` resolves it to `src/__mocks__/astro-content.ts` so Vite can find the module during test runs.

**Coverage:** `vitest.config.ts` configures `@vitest/coverage-v8` scoped to `src/lib/**/*.ts`, with lines/branches/functions/statements thresholds all set to 100. Vitest 4's v8 provider reports on every file matching `include` by default (a new file with no test shows up as 0% rather than being silently excluded), so no `all: true` flag is needed. Test files are already excluded from coverage by Vitest's own default (it appends the `test.include` glob to `coverage.exclude` automatically), so `vitest.config.ts` doesn't repeat that exclusion. `pnpm run test:coverage` runs it locally; CI runs it in the `ci` job, on Node 24 only. Astro components, pages, and layouts are deliberately out of scope, they need the Astro/browser runtime to execute meaningfully, which is what manual browser verification and Lighthouse are for, not Vitest. Keep coverage at 100% by writing the missing test case, not by carving out an exclusion or reaching for a `/* v8 ignore */` comment: those should stay rare enough to need justifying on sight.

## Lefthook and CI

Lefthook runs a pre-commit hook on the staged files: `biome check --write` (format, lint fixes and import sorting) and, for CSS and Markdown, `eslint --fix`. Configuration is in `lefthook.yml`. Files the hook changes are re-staged automatically. `pnpm install` installs the hooks (the `prepare` script runs `lefthook install --force`, which works even with a global `core.hooksPath`).

`.github/workflows/ci.yml` runs on every push and PR to `main`: `lint:check` (no autofix), `build` + `test:coverage` on Node 24, the `e2e` job (installs Chromium, runs `pnpm run test:e2e` on Node 24, so keep browser regressions and axe scans green too), and a blocking Lighthouse run (`lighthouserc.json`, median of 5 runs per page, report uploaded as an artifact). The gate requires 100 for performance, accessibility, best practices and SEO, plus a layout shift of at most 0.02, on the three audited pages. The pages are static documents with no client-side layout work, so a layout shift would mean a regression such as an unsized image or a late font swap. A flaky Lighthouse run is re-run, and a slow runner is a reason to look at the page, not to lower the gate; only the owner can bypass it, see Shipping. `test:coverage` fails the job if coverage in `src/lib` drops below 100% on any metric: see Tests. The hook covers format and lint locally, not unit tests, the typecheck or coverage, so run `pnpm run build` and `pnpm run test:coverage` before pushing if you've touched types or `src/lib`, or a failure will only surface in CI.

Dependabot (`.github/dependabot.yml`) has one npm entry (the `npm` ecosystem also reads pnpm lockfiles), because Dependabot rejects the file if two entries share a directory. npm checks weekly on Tuesdays and opens at most two PRs: `astro` and `zod` in one group, everything else in another. GitHub Actions check weekly on Fridays. Every repo has its own day and time so the PRs do not all arrive together.

## Deployment

The site is hosted on **Cloudflare Workers** (`@astrojs/cloudflare` adapter). `cloudflare.config.ts` at the project root is the source of truth. Deployment **is** Git-integrated via Cloudflare Workers Builds: **a push to `main` automatically builds and deploys to production**, and a push to any other branch (including a PR branch) gets its own isolated preview deployment at a `<hash>-timothybrits.timothybrits.workers.dev` URL, posted as a PR comment by the `cloudflare-workers-and-pages` bot. `pnpm run deploy` (build, then `cf deploy`) works as a manual CLI alternative, but **a push to `main` is itself a production deploy**: see Safety. Production domain: `timothybrits.co.za` (`site` in `astro.config.mjs`).

The `@astrojs/cloudflare` adapter (pinned exactly while it is a prerelease) hands the assets directory to the Cloudflare Vite plugin, which reads `cloudflare.config.ts`. The Worker entrypoint is `src/worker.ts`: it wraps the adapter's handler and, for a client that sends `Accept: text/markdown`, serves the page's Markdown copy. `assets.runWorkerFirst` sends page requests through it and skips `/_astro/*`, `/og/*`, `/img/*`, `/pagefind/*` and the icon files, so add a new static folder or icon there if it is large or hot. The Worker asks the assets binding with the client's own request so `_redirects` still return redirects, and falls through to the Astro handler on a 404 (`/health`, unknown paths). Other small files (feeds, `robots.txt`, `llms.txt`) do pass through it, which is accepted. `astro build` (and `cf build`, which runs it) writes Cloudflare Build Output to `.cloudflare/output/v1/workers/default/` (`assets/` holds the static files, `_headers` included, `bundle/` the Worker). That directory, not `dist/`, is what `cf deploy` uploads and what Lighthouse serves; it is git-ignored. Do not edit it by hand.

The Cloudflare dashboard (Workers & Pages, timothybrits, Settings, Build) uses build command `pnpm run build`, deploy command `pnpm run deploy:ci` (just `cf deploy`) and preview command `pnpm exec cf previews deploy` for non-production branches.

**Bindings** (declared in `cloudflare.config.ts`): only `ASSETS`, the static assets binding serving everything under `.cloudflare/output/v1/workers/default/assets`. There is no database, rate limiter or secret. A `public/_redirects` file sends the removed `/1999` section to `/` and the removed local elections post to `/blog`.


Two adapter features are deliberately turned off in `astro.config.mjs` rather than left at their defaults: `session: false` (the site has no per-user state, so there's no reason to provision a KV namespace for Astro's Sessions API) and `imageService: "passthrough"` (the site doesn't use `astro:assets`' `<Image>`/`getImage()`, only its `Font` API, so there's no reason to provision a Cloudflare Images binding). Both would otherwise be auto-provisioned on deploy.

**Observability:** `cloudflare.config.ts` sets `observability.enabled: true` (Workers Logs, and live tailing with `cf` once deployed).

Workers static assets reads `public/_headers` and `public/_redirects` natively. `_headers` sets security headers (a strict CSP, HSTS, frame/referrer/permissions policy) and cache rules for every response, plus long cache lifetimes for `/_astro/*`, `/og/*`, and static image types. **If you add a new external resource**, a script, font, image, or API call from a new origin: the CSP's `default-src 'self'` will silently block it in production even though it works fine in `pnpm run dev`. Update the matching `-src` directive in `public/_headers` at the same time. `script-src` has no `'unsafe-inline'`: `assetsInlineLimit: 0` in `astro.config.mjs` keeps page scripts as files, so do not add an inline script or event handler (a JSON-LD data block is fine).

## Architecture

**How a page is assembled:** `Layout.astro` owns the head (meta, Open Graph, JSON-LD), the skip link, the header with the main nav and the sheet strip (a mono line with the page's `sheet` label and the coordinates of Pretoria), `<main id="main-content">` and the footer. A page passes `sheet` and fills the slot; standalone pages put a `.page` wrapper with an `h1.page-title` inside, which `typography.css` styles as the reading column. The nav is the `NAV` constant in `Layout.astro`; adding a page to it is the whole job. There is no client router: every navigation is a normal page load, and the only site-wide scripts are `src/scripts/email.ts` and `src/scripts/egg.ts`.

**Blog:** posts live in `src/content/blog/`, loaded by `src/content.config.ts` with Astro's `glob()` loader. Shared helpers are in `src/lib/blog.ts`. Three build-time feeds (`/rss.xml`, `/atom.xml`, `/feed.json`) share `getFeedItems` from `src/lib/feed.ts`; XML escaping lives in `src/lib/xml.ts`. Post pages include a reading-progress bar, code-copy and share controls and a contents list when `getTocHeadings` finds at least three h2/h3 headings. `PostListItem.astro` takes a `level` so its title is an `h3` (the default) under a section heading or an `h2` on a page of its own; `/blog` lists posts as `h3`s under its Start here and All posts headings.

**SEO/crawler endpoints:** `src/pages/robots.txt.ts`, `src/pages/llms.txt.ts`, `src/pages/llms-full.txt.ts` and `src/pages/blog/[slug].md.ts` are generated at build time. `robots.txt` (built by `buildRobotsTxt` in `src/lib/llm.ts`) allows every crawler, names the AI agents in `AI_USER_AGENTS` in the same group and points to the sitemap. `llms.txt` lists every page and links each post to its Markdown copy at `/blog/<slug>.md`, and `llms-full.txt` holds every post in full. Every page links `/llms.txt` from its head, its footer and a `Link` header in `public/_headers`. Post pages also link their copy with `<link rel="alternate" type="text/markdown">` (the `markdownHref` prop of `Layout.astro`). All of it pulls from `src/lib/blog.ts`, so a new post appears automatically and a `draft: true` post is excluded. Every other page gets a Markdown copy too: the `markdown-pages` integration (`src/integrations/markdown-pages.ts`) converts each built page's `<main>` with `htmlToMarkdown` (`src/lib/page-markdown.ts`) and writes it beside the page (`/now` gives `/now.md`, `/` gives `/index.md`; paths come from `src/lib/negotiate.ts`). The Worker serves it for `Accept: text/markdown` and adds `Vary: Accept` to every response. Chrome that means nothing in text (scripts, buttons, `aria-hidden` drawings, `no-print` controls) is dropped, so keep new decorative or interactive chrome marked that way.

**Design system (Datum):** every colour is a token in `tokens.css`, never hard-coded in site CSS. Day: paper `#f4f1ea`, ink `#1c1b22`, ink-soft `#3a3743`, muted `#5a5666`, jacaranda `#4a2f8a` for links, buttons and the focus ring. Night, from `prefers-color-scheme: dark`: paper `#17141f`, ink `#ece8f4`, link and accent `#cdbcf5`. Both follow the system setting; there is no toggle. `src/lib/contrast.test.ts` reads `tokens.css` and holds AAA (7:1) for ink, ink-soft and links on both surfaces, AA for the muted metadata colour, 7:1 for button text, and 3:1 for the focus ring and rules, so a colour change that breaks contrast fails a test. Code blocks stay one light surface (`--code-bg`) in both schemes so the syntax colours in `src/lib/code-theme.ts` (at least 5:1 there, checked by `code-theme.test.ts`) are measured once. Type: Newsreader (`--font-serif`) for reading and headings, JetBrains Mono (`--font-mono`) for coordinates, labels and code, both served locally through Astro's font API; no more than two typefaces. Rules are the structure: a 1.5px ink rule under the header, hairlines between rows, a double rule above the footer. Print is always black on white.

**Styling:** `tokens.css`, `base.css`, `typography.css` (including the `.page` reading column and the `.contour` drawing), `shell.css` (header, strip, footer, buttons, project cards, post lists), `code.css` and `print.css`, all imported by `Layout.astro`. Page-level scoped styles use one `:global()` per selector. Motion is limited to CSS transitions and the easter-egg animations, and `prefers-reduced-motion` turns transitions and smooth scrolling off and keeps the animations from starting.

**Accessibility:** use real buttons and links and hide decorative drawings (`Contour.astro`, survey-mark triangles) from assistive technology. Nav, footer links, buttons, the contents list and post navigation are at least 44px tall. Focus is a 3px ring in the accent colour with 3px offset, never removed. The current nav page carries `aria-current="page"`. The home page and every standalone page need a single `h1` and no skipped heading levels (the Now section keeps its own label in a paragraph because `now.md` supplies `h2`s). Nothing traps focus, and nothing needs a pointer or JavaScript to reach content.

**Easter eggs:** `src/scripts/egg.ts` holds them, with the logic in `src/lib/easter-eggs.ts` (tested): a console greeting, a hidden word that briefly plots the contours and relabels the sheet strip (ignored in form fields), and jacaranda petals in October and November. The 404 message, the summit tooltip in `Contour.astro` and the print title block (`.print-block`) are the rest. Every egg is decorative: nothing needed to read the site depends on it, anything that is only a drawing (the petals) is `aria-hidden`, anything that moves is off under `prefers-reduced-motion`, and only the title block prints. Keep the text of every egg, the 404 messages and the field notes clear of war, bombing, violence and death, because the footer's note about Malak appears on every page. Add new ones the same way and extend the easter-egg test in `e2e/site.spec.ts`.

**Field note:** the home page shows one joke from `FIELD_NOTES` in `src/lib/field-notes.ts`, chosen in the browser by `egg.ts` and never the same twice in a session. The line is empty and `visibility: hidden` in the HTML, with its height reserved, so filling it in moves nothing and the page without JavaScript is unchanged. Keep notes short (the test caps the length), readable without knowing the reference, and out of the footer, where the Malak note lives. Add one by adding a string to the list.

**Hiding an element from print:** add the `no-print` class directly to it. `print.css` defines the single rule; every component that has interactive chrome not worth printing (nav, footer, share and copy buttons, the progress bar, back links) applies the class itself. Add it to any new interactive UI the same way.

**Markdown plugins:** `remark-smartypants` and `rehype-external-links` share options from `src/lib/markdown-config.ts` between Astro and feeds. `rehypeWidow` (`src/lib/rehype-widow.ts`, site pages only) ties the last two words of a paragraph with a no-break space. `computeReadingTime` in `src/lib/blog.ts` strips markdown syntax before counting words, keeping index and post estimates identical. The e2e axe scans cover every post with a highlighted fence.

**Build pipeline:** Astro integrations run at build time: `@astrojs/sitemap` and `astro-pagefind` (full-text search of blog post bodies only: `data-pagefind-body` is on the post article; search UI is rendered in the blog index via `astro-pagefind/components/Search`). `@astrojs/rss` is used by `rss.xml.ts`.

**OG images:** `/og/[slug].png.ts` (one card per post, the default card and the Malak page's card) uses `satori` and `sharp` at build time: the night sheet with the post title in Newsreader (from `@fontsource/newsreader`), the contour hill and the coordinates. Satori cannot read CSS variables, so the file repeats the night tokens.

**Health check:** `GET` and `HEAD /health` (`src/pages/health.ts`, `prerender = false`) return 200 with `{"status":"ok"}`, `Content-Type: application/json` and `Cache-Control: no-store`, built by `healthResponse` in `src/lib/health.ts`. It is for uptime monitors and proves only that the Worker answers. It must stay on demand, since a prerendered file would be served by the static assets layer. Worker responses do not get `public/_headers`, so it carries no security headers. It is `Disallow`ed in `robots.txt` and is not in the sitemap or `llms.txt`.

**Standalone pages:** `/now`, `/work`, `/uses`, `/colophon` and `/malak` import markdown from `src/sections/` and use the `.page` reading column; `/projects` shows the same cards as the home page, and `/projects/mapcairn` and `/projects/geolint` hold the long write-ups. Add new routes to the `NAV` constant if they belong in the header, to `llms.txt`, and to the e2e page list; the sitemap and search index are generated automatically.

**Components:** `Contour.astro` (the decorative hill), `Tatreez.astro` (the stitched star on `/malak` and its share card, drawn from `src/lib/tatreez.ts`), `PostListItem.astro` and `TagList.astro`.

**SEO:** `Layout.astro` accepts `title`, `description`, `image`, `robots` and `type` props, and generates Open Graph tags, Twitter card tags and hand-built JSON-LD.

## Known Astro quirks

**`:global()` multi-selector lists are silently dropped.** Astro's scoped style compiler discards, with nothing emitted at build time, a rule that lists several selectors inside a single `:global()`, such as `:global(.section-blog, .section-writing) { ... }`. Always use one `:global()` per selector (`:global(.section-blog), :global(.section-writing) { ... }`) when applying shared styles to multiple global classes.

**Prerendering runs inside a `workerd` sandbox by default, not Node.** Since Astro 6 / `@astrojs/cloudflare` v13, prerendered (static) pages are built by actually executing the Worker inside a `workerd`/Miniflare sandbox to match production as closely as possible, not plain Node, even though the output is 100% static HTML. Any prerendered route that depends on a native addon (`sharp`) or other `workerd`-incompatible Node/npm code will fail the build with an unhelpful `No such module` or WASM-compile error, even though it worked fine before the adapter was added. `astro.config.mjs` sets `adapter: cloudflare({ prerenderEnvironment: "node" })` for exactly this reason, `/og/[slug].png.ts` uses `sharp`. The one on-demand route, `/health` (`prerender = false`), always runs in `workerd`, since that is the real production runtime.
