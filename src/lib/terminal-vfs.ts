import {
  type DirNode,
  type FileNode,
  type FsNode,
  lookup,
  type RootNode,
} from "./terminal-fs";

export type VfsError =
  | "missing"
  | "denied"
  | "exists"
  | "is-dir"
  | "not-dir"
  | "busy"
  | "into-self"
  | "unreadable";

export const NOTES = "notes";

/** Only `~/notes` and what is inside it can be changed. Everything else on the site is read-only. */
export function isWritable(segments: string[]): boolean {
  return segments.length > 0 && segments[0].toLowerCase() === NOTES;
}

const exact = (dir: DirNode, name: string): FsNode | undefined =>
  dir.children.find((child) => child.name === name);

function parentOf(root: RootNode, segments: string[]): DirNode | VfsError {
  const dir = lookup(root, segments.slice(0, -1));
  if (!dir) {
    return "missing";
  }
  return dir.type === "dir" ? dir : "not-dir";
}

const noteFile = (name: string, content: string): FileNode => ({
  type: "file",
  name,
  kind: "note",
  title: name,
  date: "",
  info: "",
  content,
});

/** Creates a file or replaces or extends its text. */
export function writeFile(
  root: RootNode,
  segments: string[],
  content: string,
  append: boolean
): VfsError | undefined {
  if (segments.length === 0) {
    return "is-dir";
  }
  const dir = parentOf(root, segments);
  if (typeof dir === "string") {
    return dir;
  }
  if (!isWritable(segments)) {
    return "denied";
  }
  const name = segments[segments.length - 1];
  const existing = exact(dir, name);
  if (existing?.type === "dir") {
    return "is-dir";
  }
  if (existing) {
    existing.content = append ? `${existing.content ?? ""}${content}` : content;
    return undefined;
  }
  dir.children.push(noteFile(name, content));
  return undefined;
}

/** Creates an empty file unless the name exists already. */
export function touch(
  root: RootNode,
  segments: string[]
): VfsError | undefined {
  const existing = lookup(root, segments);
  if (existing) {
    return isWritable(segments) || existing.type === "dir"
      ? undefined
      : "denied";
  }
  return writeFile(root, segments, "", false);
}

export function makeDir(
  root: RootNode,
  segments: string[],
  parents: boolean
): VfsError | undefined {
  const existing = lookup(root, segments);
  if (existing) {
    return parents && existing?.type === "dir" ? undefined : "exists";
  }
  if (!isWritable(segments)) {
    if (parents) {
      return "denied";
    }
    const dir = parentOf(root, segments);
    return typeof dir === "string" ? dir : "denied";
  }
  let dir = lookup(root, [segments[0]]) as DirNode;
  for (const [index, name] of segments.slice(1).entries()) {
    let next = exact(dir, name);
    if (!next) {
      if (!parents && index < segments.length - 2) {
        return "missing";
      }
      next = { type: "dir", name, children: [] };
      dir.children.push(next);
    }
    if (next.type === "file") {
      return "not-dir";
    }
    dir = next;
  }
  return undefined;
}

export function remove(
  root: RootNode,
  segments: string[],
  recursive: boolean
): VfsError | undefined {
  if (!isWritable(segments)) {
    return "denied";
  }
  if (segments.length === 1) {
    return "busy";
  }
  const dir = parentOf(root, segments);
  if (typeof dir === "string") {
    return dir;
  }
  const name = segments[segments.length - 1];
  const node = exact(dir, name);
  if (!node) {
    return "missing";
  }
  if (node.type === "dir" && !recursive) {
    return "is-dir";
  }
  dir.children = dir.children.filter((child) => child !== node);
  return undefined;
}

const inside = (path: string[], folder: string[]) =>
  path.length >= folder.length && folder.every((part, i) => path[i] === part);

/** Copies a file, or a whole folder, into a new name. `read` supplies the text of files that are not notes. */
export function copyTree(
  root: RootNode,
  source: FsNode,
  sourceSegments: string[],
  target: string[],
  read: (file: FileNode) => string | undefined
): VfsError | undefined {
  if (source.type === "file") {
    const text = read(source);
    return text === undefined
      ? "unreadable"
      : writeFile(root, target, text, false);
  }
  if (inside(target, sourceSegments)) {
    return "into-self";
  }
  const made = makeDir(root, target, false);
  if (made) {
    return made;
  }
  for (const child of [...source.children]) {
    const error = copyTree(
      root,
      child,
      [...sourceSegments, child.name],
      [...target, child.name],
      read
    );
    if (error) {
      return error;
    }
  }
  return undefined;
}

/** Renames or moves a note or folder. The target is the full new path. */
export function moveNode(
  root: RootNode,
  from: string[],
  to: string[]
): VfsError | undefined {
  if (!isWritable(from)) {
    return "denied";
  }
  if (from.length === 1) {
    return "busy";
  }
  const source = parentOf(root, from);
  if (typeof source === "string") {
    return source;
  }
  const node = exact(source, from[from.length - 1]);
  if (!node) {
    return "missing";
  }
  if (inside(to, from)) {
    return "into-self";
  }
  const destination = parentOf(root, to);
  if (typeof destination === "string") {
    return destination;
  }
  if (!isWritable(to)) {
    return "denied";
  }
  const name = to[to.length - 1];
  const clash = exact(destination, name);
  if (clash?.type === "dir") {
    return "exists";
  }
  source.children = source.children.filter((child) => child !== node);
  destination.children = destination.children.filter(
    (child) => child !== clash
  );
  node.name = name;
  destination.children.push(node);
  return undefined;
}
