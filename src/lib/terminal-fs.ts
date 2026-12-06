import { type Line, plain, seg } from "./terminal-output";

export interface TerminalContext {
  windows: { id: string; description: string }[];
  pages: { name: string; path: string; description: string }[];
  posts: { slug: string; title: string; date: string; description: string }[];
  feeds: { name: string; path: string; description: string }[];
  projects: { name: string; url: string; description: string }[];
}

export type EntryKind = "post" | "page" | "program" | "feed" | "note";

export type Target =
  | { type: "navigate"; path: string }
  | { type: "open-window"; id: string }
  | { type: "open-url"; path: string };

/**
`content` is the text of a post (once the index has loaded) or of a note the
visitor wrote. Pages, programs and feeds have a `target` and no text.
*/
export interface FileNode {
  type: "file";
  name: string;
  kind: EntryKind;
  title: string;
  date: string;
  info: string;
  target?: Target;
  content?: string;
}

export interface DirNode {
  type: "dir";
  name: string;
  children: FsNode[];
}

export type FsNode = FileNode | DirNode;

/** The home folder holds folders only, which keeps lookups free of file checks. */
export interface RootNode extends DirNode {
  children: DirNode[];
}

export const HOME_PATH = "/home/visitor";

/** The visitor's own folder, the one place the shell may write. */
export function createNotes(): DirNode {
  return { type: "dir", name: "notes", children: [] };
}

/** `texts` maps a post slug to its plain text, and is empty until the index has loaded. */
export function buildFs(
  ctx: TerminalContext,
  notes: DirNode = createNotes(),
  texts: Record<string, string> = {}
): RootNode {
  const dir = (name: string, children: FsNode[]): DirNode => ({
    type: "dir",
    name,
    children,
  });
  const children = [
    dir(
      "writing",
      ctx.posts.map(
        (post): FileNode => ({
          type: "file",
          name: `${post.slug}.md`,
          kind: "post",
          title: post.title,
          date: post.date,
          info: post.description,
          target: { type: "navigate", path: `/blog/${post.slug}` },
          ...(Object.hasOwn(texts, post.slug)
            ? { content: texts[post.slug] }
            : {}),
        })
      )
    ),
    dir(
      "pages",
      ctx.pages.map(
        (page): FileNode => ({
          type: "file",
          name: `${page.name}.md`,
          kind: "page",
          title: page.name,
          date: "",
          info: page.description,
          target: { type: "navigate", path: page.path },
        })
      )
    ),
    dir(
      "programs",
      ctx.windows.map(
        ({ id, description }): FileNode => ({
          type: "file",
          name: id,
          kind: "program",
          title: id,
          date: "",
          info: description,
          target: { type: "open-window", id },
        })
      )
    ),
    dir(
      "feeds",
      ctx.feeds.map(
        (feed): FileNode => ({
          type: "file",
          name: feed.name,
          kind: "feed",
          title: feed.name,
          date: "",
          info: feed.description,
          target: { type: "open-url", path: feed.path },
        })
      )
    ),
    notes,
  ];
  return { type: "dir", name: "~", children };
}

export function cwdSegments(cwd: string): string[] {
  return cwd.split("/").slice(1);
}

export function segmentsToCwd(segments: string[]): string {
  return ["~", ...segments].join("/");
}

export function absolutePath(cwd: string): string {
  return [HOME_PATH, ...cwdSegments(cwd)].join("/");
}

/**
Turns what was typed into path segments below the home folder. `~`, `/` and
the home path all mean home, and `..` never climbs above it.
*/
export function resolvePath(cwd: string, input: string): string[] {
  let rest = input;
  let segments: string[];
  if (rest.startsWith(HOME_PATH)) {
    rest = rest.slice(HOME_PATH.length);
    segments = [];
  } else if (rest.startsWith("~") || rest.startsWith("/")) {
    rest = rest.slice(1);
    segments = [];
  } else {
    segments = cwdSegments(cwd);
  }
  for (const part of rest.split("/")) {
    if (part === "..") {
      segments.pop();
    } else if (part !== "" && part !== ".") {
      segments.push(part);
    }
  }
  return segments;
}

function childByName(dir: DirNode, name: string): FsNode | undefined {
  const wanted = name.toLowerCase();
  return (
    dir.children.find((child) => child.name.toLowerCase() === wanted) ??
    dir.children.find((child) => child.name.toLowerCase() === `${wanted}.md`)
  );
}

export function lookup(root: DirNode, segments: string[]): FsNode | undefined {
  let node: FsNode = root;
  for (const part of segments) {
    if (node.type !== "dir") {
      return undefined;
    }
    const next = childByName(node, part);
    if (!next) {
      return undefined;
    }
    node = next;
  }
  return node;
}

/** The real names along a path that exists, so a folder typed as `Notes` is kept as `notes`. */
export function canonicalSegments(root: DirNode, segments: string[]): string[] {
  return segments.map(
    (_, index) => (lookup(root, segments.slice(0, index + 1)) as FsNode).name
  );
}

/** What a file reads as: its own text, a one-line summary for pages, programs and feeds, nothing for a post that has not loaded. */
export function fileText(node: FileNode): string | undefined {
  if (node.content !== undefined) {
    return node.content;
  }
  return node.kind === "post" ? undefined : `${node.title}\n${node.info}`;
}

/** A file anywhere in the tree by its bare name, so `open now` works from any folder. */
export function findFile(root: RootNode, name: string): FileNode | undefined {
  for (const folder of root.children) {
    const hit = childByName(folder, name);
    if (hit?.type === "file") {
      return hit;
    }
  }
  return undefined;
}

/**
What a path argument names. A bare name with no slash that is not in the
current folder is looked for in every folder, so `open now` works anywhere.
*/
export function findNode(
  root: RootNode,
  cwd: string,
  name: string
): { node: FsNode; segments: string[] } | undefined {
  const segments = resolvePath(cwd, name);
  const node =
    lookup(root, segments) ??
    (name.includes("/") ? undefined : findFile(root, name));
  return node ? { node, segments } : undefined;
}

/** The entries of the folder a path prefix names, for completion and globbing. Empty when it is not a folder. */
export function entriesFor(
  root: RootNode,
  cwd: string,
  prefix: string
): { name: string; dir: boolean }[] {
  const node = lookup(root, resolvePath(cwd, prefix || "."));
  return node?.type === "dir"
    ? node.children.map((child) => ({
        name: child.name,
        dir: child.type === "dir",
      }))
    : [];
}

export function nodeStyle(node: FsNode) {
  if (node.type === "dir") {
    return "dir";
  }
  return node.kind === "program" ? "exec" : "file";
}

export function displayName(node: FsNode): string {
  return node.type === "dir" ? `${node.name}/` : node.name;
}

function perms(node: FsNode): string {
  if (node.type === "dir") {
    return "drwxr-xr-x";
  }
  return node.kind === "program" ? "-rwxr-xr-x" : "-rw-r--r--";
}

function packNames(nodes: FsNode[], columns: number): Line[] {
  const lines: Line[] = [];
  let current: Line = [];
  let width = 0;
  for (const node of nodes) {
    const name = displayName(node);
    if (current.length > 0 && width + name.length + 2 > columns) {
      lines.push(current);
      current = [];
      width = 0;
    }
    if (current.length > 0) {
      current.push(seg("  "));
      width += 2;
    }
    current.push(seg(name, nodeStyle(node)));
    width += name.length;
  }
  lines.push(current);
  return lines;
}

function longRow(node: FsNode, nameWidth: number): Line {
  const date = node.type === "file" && node.date ? node.date : "-";
  const about = node.type === "file" && node.kind === "post" ? node.title : "";
  const text = node.type === "file" ? about || node.info : "";
  const row: Line = [
    seg(perms(node), "dim"),
    seg(`  ${date.padEnd(11)}  `, "dim"),
    seg(
      displayName(node).padEnd(nameWidth) + (text ? "  " : ""),
      nodeStyle(node)
    ),
  ];
  if (text) {
    row.push(seg(text));
  }
  return row;
}

/** What `ls` prints for one node: a folder's children, or the file itself. */
export function listNode(node: FsNode, long: boolean, columns: number): Line[] {
  return listEntries(
    node.type === "dir" ? node.children : [node],
    long,
    columns
  );
}

/** Lays out a list of nodes in columns, or as one long row each. */
export function listEntries(
  entries: FsNode[],
  long: boolean,
  columns: number
): Line[] {
  if (entries.length === 0) {
    return [];
  }
  if (!long) {
    return packNames(entries, columns);
  }
  const nameWidth = Math.max(...entries.map((e) => displayName(e).length));
  return entries.map((entry) => longRow(entry, nameWidth));
}

function treeRows(dir: DirNode, prefix: string, counts: number[]): Line[] {
  const rows: Line[] = [];
  dir.children.forEach((child, index) => {
    const last = index === dir.children.length - 1;
    rows.push([
      seg(`${prefix}${last ? "└── " : "├── "}`, "dim"),
      seg(displayName(child), nodeStyle(child)),
    ]);
    if (child.type === "dir") {
      counts[0] += 1;
      rows.push(
        ...treeRows(child, `${prefix}${last ? "    " : "│   "}`, counts)
      );
    } else {
      counts[1] += 1;
    }
  });
  return rows;
}

export function treeLines(node: FsNode, label: string): Line[] {
  if (node.type === "file") {
    return [
      [seg(label, nodeStyle(node))],
      plain(""),
      plain("0 directories, 1 file"),
    ];
  }
  const counts = [0, 0];
  const rows = treeRows(node, "", counts);
  const dirs = `${counts[0]} ${counts[0] === 1 ? "directory" : "directories"}`;
  const files = `${counts[1]} ${counts[1] === 1 ? "file" : "files"}`;
  return [[seg(label, "dir")], ...rows, plain(""), plain(`${dirs}, ${files}`)];
}
