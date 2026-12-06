import type { Target, TerminalContext } from "./terminal-fs";
import { blank, type Line, plain, seg } from "./terminal-output";

export type ExternalTarget = { type: "open-external"; url: string };

export type PetalAction = Target | ExternalTarget;

export interface PetalPackage {
  name: string;
  section: "projects" | "pages" | "programs";
  description: string;
  target: PetalAction;
}

export interface PetalResult {
  lines: Line[];
  action?: PetalAction;
}

const USAGE = "Usage: petal list | install <name> | search <word> | update";

/** Everything `petal` can name, built from the same context as the filesystem so nothing is listed twice. */
export function packageList(ctx: TerminalContext): PetalPackage[] {
  return [
    ...ctx.projects.map(
      (project): PetalPackage => ({
        name: project.name,
        section: "projects",
        description: project.description,
        target: { type: "open-external", url: project.url },
      })
    ),
    ...ctx.pages.map(
      (page): PetalPackage => ({
        name: page.name,
        section: "pages",
        description: page.description,
        target: { type: "navigate", path: page.path },
      })
    ),
    ...ctx.windows.map(
      ({ id, description }): PetalPackage => ({
        name: id,
        section: "programs",
        description,
        target: { type: "open-window", id },
      })
    ),
  ];
}

const MAX_BLURB = 42;

/** A table cell is one short line, so a long project description is cut at a word. */
function shorten(text: string): string {
  if (text.length <= MAX_BLURB) {
    return text;
  }
  const head = text.slice(0, MAX_BLURB);
  const space = head.lastIndexOf(" ");
  return `${space > 0 ? head.slice(0, space) : head}...`;
}

function rows(packages: PetalPackage[]): Line[] {
  const width = Math.max(
    ...packages.map((pkg) => pkg.name.length + pkg.section.length + 1)
  );
  return packages.map((pkg) => [
    seg(pkg.name, "key"),
    seg(`/${pkg.section}`.padEnd(width - pkg.name.length), "dim"),
    seg(`  ${shorten(pkg.description)}`),
  ]);
}

function install(name: string, ctx: TerminalContext): PetalResult {
  if (!name) {
    return {
      lines: [[seg("E: No package name given. Try petal list.", "error")]],
    };
  }
  const wanted = name.toLowerCase();
  const found = packageList(ctx).find((pkg) => pkg.name === wanted);
  if (!found) {
    return {
      lines: [[seg(`E: Unable to locate package ${name}`, "error")]],
    };
  }
  return {
    lines: [
      plain("Reading package lists... Done"),
      [seg(`Installing ${found.name}...`, "ok")],
    ],
    action: found.target,
  };
}

function search(words: string[], ctx: TerminalContext): PetalResult {
  if (words.length === 0) {
    return { lines: [plain("Usage: petal search <word>")] };
  }
  const wanted = words.map((word) => word.toLowerCase());
  const hits = packageList(ctx).filter((pkg) => {
    const haystack =
      `${pkg.name} ${pkg.section} ${pkg.description}`.toLowerCase();
    return wanted.every((word) => haystack.includes(word));
  });
  if (hits.length === 0) {
    return { lines: [plain(`No packages match '${words.join(" ")}'.`)] };
  }
  return { lines: rows(hits) };
}

function update(ctx: TerminalContext): PetalResult {
  const lines: Line[] = [
    plain("Hit:1 timothybrits.co.za"),
    [seg("All packages are up to date.", "ok")],
  ];
  const [latest] = ctx.posts;
  if (latest) {
    lines.push(
      blank(),
      [seg("Latest writing: ", "dim"), seg(latest.title, "accent")],
      [seg(`  /blog/${latest.slug}`, "dim")]
    );
  }
  return { lines };
}

export function petal(args: string[], ctx: TerminalContext): PetalResult {
  const [subcommand, ...rest] = args;
  switch (subcommand?.toLowerCase()) {
    case undefined:
      return { lines: [plain(USAGE)] };
    case "list":
      return {
        lines: [plain("Listing... Done"), ...rows(packageList(ctx))],
      };
    case "install":
      return install(rest.join(" "), ctx);
    case "search":
      return search(rest, ctx);
    case "update":
      return update(ctx);
    default:
      return {
        lines: [
          [seg(`petal: unknown command '${subcommand}'`, "error")],
          plain(USAGE),
        ],
      };
  }
}
