import { describe, expect, it } from "vitest";
import {
  absolutePath,
  buildFs,
  canonicalSegments,
  createNotes,
  cwdSegments,
  displayName,
  entriesFor,
  type FileNode,
  fileText,
  findFile,
  findNode,
  listEntries,
  listNode,
  lookup,
  nodeStyle,
  resolvePath,
  segmentsToCwd,
  type TerminalContext,
  treeLines,
} from "./terminal-fs";
import { lineText } from "./terminal-output";

const ctx: TerminalContext = {
  windows: [
    { id: "terminal", description: "Type commands to find your way round" },
    { id: "music", description: "Quiet synth loops, off until you ask" },
  ],
  pages: [
    { name: "now", path: "/now", description: "what I am up to" },
    { name: "work", path: "/work", description: "the condensed cv" },
  ],
  posts: [
    {
      slug: "hello-world",
      title: "Hello world",
      date: "1 Jan 2026",
      description: "A first post",
    },
    {
      slug: "turning-28",
      title: "Turning 28",
      date: "2 Feb 2026",
      description: "A birthday",
    },
  ],
  feeds: [{ name: "rss.xml", path: "/rss.xml", description: "an RSS feed" }],
  projects: [],
};

const root = buildFs(ctx);
const text = (lines: ReturnType<typeof listNode>) => lines.map(lineText);

describe("buildFs", () => {
  it("has the four site folders and the writable notes folder", () => {
    expect(root.children.map((child) => child.name)).toEqual([
      "writing",
      "pages",
      "programs",
      "feeds",
      "notes",
    ]);
  });

  it("puts the text of loaded posts on the post files", () => {
    const loaded = buildFs(ctx, createNotes(), { "hello-world": "Body" });
    expect(findFile(loaded, "hello-world")?.content).toBe("Body");
    expect(findFile(loaded, "turning-28")?.content).toBeUndefined();
  });

  it("describes a program with its own blurb", () => {
    expect(findFile(root, "music")?.info).toBe(
      "Quiet synth loops, off until you ask"
    );
  });

  it("reads files as text", () => {
    expect(fileText(findFile(root, "hello-world") as FileNode)).toBeUndefined();
    expect(fileText(findFile(root, "now") as FileNode)).toBe(
      "now\nwhat I am up to"
    );
    const loaded = buildFs(ctx, createNotes(), { "hello-world": "Body" });
    expect(fileText(findFile(loaded, "hello-world") as FileNode)).toBe("Body");
  });

  it("lists a note without a description in a long listing", () => {
    const notes = createNotes();
    notes.children.push({
      type: "file",
      name: "a.txt",
      kind: "note",
      title: "a.txt",
      date: "",
      info: "",
      content: "x",
    });
    expect(text(listNode(notes, true, 80))).toEqual([
      "-rw-r--r--  -            a.txt",
    ]);
  });

  it("keeps the real spelling of the folders along a path", () => {
    expect(canonicalSegments(root, ["Writing"])).toEqual(["writing"]);
    expect(canonicalSegments(root, [])).toEqual([]);
  });

  it("shares the notes folder it is given", () => {
    const notes = createNotes();
    expect(buildFs(ctx, notes).children.at(-1)).toBe(notes);
  });

  it("maps posts, pages, programs and feeds to targets", () => {
    expect(findFile(root, "hello-world")?.target).toEqual({
      type: "navigate",
      path: "/blog/hello-world",
    });
    expect(findFile(root, "now")?.target).toEqual({
      type: "navigate",
      path: "/now",
    });
    expect(findFile(root, "music")?.target).toEqual({
      type: "open-window",
      id: "music",
    });
    expect(findFile(root, "rss.xml")?.target).toEqual({
      type: "open-url",
      path: "/rss.xml",
    });
  });
});

describe("paths", () => {
  it("converts between cwd strings and segments", () => {
    expect(cwdSegments("~")).toEqual([]);
    expect(cwdSegments("~/writing")).toEqual(["writing"]);
    expect(segmentsToCwd([])).toBe("~");
    expect(segmentsToCwd(["a", "b"])).toBe("~/a/b");
    expect(absolutePath("~/pages")).toBe("/home/visitor/pages");
  });

  it("resolves relative, home, absolute and parent paths", () => {
    expect(resolvePath("~/writing", "")).toEqual(["writing"]);
    expect(resolvePath("~", "writing")).toEqual(["writing"]);
    expect(resolvePath("~/writing", "..")).toEqual([]);
    expect(resolvePath("~", "../..")).toEqual([]);
    expect(resolvePath("~/writing", "~")).toEqual([]);
    expect(resolvePath("~/writing", "~/pages")).toEqual(["pages"]);
    expect(resolvePath("~/writing", "/pages/")).toEqual(["pages"]);
    expect(resolvePath("~/writing", "/home/visitor/feeds")).toEqual(["feeds"]);
    expect(resolvePath("~", "./pages//now")).toEqual(["pages", "now"]);
  });

  it("looks nodes up, tolerating a missing .md and case", () => {
    expect(lookup(root, [])).toBe(root);
    expect(lookup(root, ["writing"])?.type).toBe("dir");
    expect(lookup(root, ["writing", "hello-world.md"])?.name).toBe(
      "hello-world.md"
    );
    expect(lookup(root, ["Writing", "HELLO-WORLD"])?.name).toBe(
      "hello-world.md"
    );
    expect(lookup(root, ["nowhere"])).toBeUndefined();
    expect(lookup(root, ["writing", "hello-world.md", "x"])).toBeUndefined();
  });

  it("finds a file anywhere by bare name and skips folders", () => {
    expect(findFile(root, "turning-28.md")?.kind).toBe("post");
    expect(findFile(root, "writing")).toBeUndefined();
    expect(findFile(root, "missing")).toBeUndefined();
  });
});

describe("names and styles", () => {
  it("styles folders, programs and files", () => {
    const writing = lookup(root, ["writing"]);
    const program = lookup(root, ["programs", "terminal"]);
    const post = lookup(root, ["writing", "hello-world"]);
    expect(writing && nodeStyle(writing)).toBe("dir");
    expect(program && nodeStyle(program)).toBe("exec");
    expect(post && nodeStyle(post)).toBe("file");
    expect(writing && displayName(writing)).toBe("writing/");
    expect(post && displayName(post)).toBe("hello-world.md");
  });
});

describe("listNode", () => {
  it("packs short names to the width", () => {
    const wide = text(listNode(root, false, 80));
    expect(wide).toEqual(["writing/  pages/  programs/  feeds/  notes/"]);
    const narrow = text(listNode(root, false, 20));
    expect(narrow).toEqual(["writing/  pages/", "programs/  feeds/", "notes/"]);
  });

  it("prints nothing for an empty folder", () => {
    expect(
      listNode({ type: "dir", name: "x", children: [] }, false, 40)
    ).toEqual([]);
  });

  it("prints a file as itself", () => {
    const post = lookup(root, ["writing", "hello-world"]);
    expect(post && text(listNode(post, false, 40))).toEqual(["hello-world.md"]);
  });

  it("prints a long listing with dates, titles and descriptions", () => {
    const posts = lookup(root, ["writing"]);
    const rows = posts ? text(listNode(posts, true, 80)) : [];
    expect(rows[0]).toBe(
      "-rw-r--r--  1 Jan 2026   hello-world.md  Hello world"
    );
    const pages = lookup(root, ["pages"]);
    expect(pages && text(listNode(pages, true, 80))[0]).toBe(
      "-rw-r--r--  -            now.md   what I am up to"
    );
    expect(text(listNode(root, true, 80))[0]).toBe(
      "drwxr-xr-x  -            writing/ "
    );
    const programs = lookup(root, ["programs"]);
    expect(programs && text(listNode(programs, true, 80))[0]).toContain(
      "-rwxr-xr-x"
    );
  });
});

describe("treeLines", () => {
  it("draws the tree with a summary", () => {
    const rows = text(treeLines(root, "~"));
    expect(rows[0]).toBe("~");
    expect(rows).toContain("├── writing/");
    expect(rows).toContain("│   ├── hello-world.md");
    expect(rows).toContain("├── feeds/");
    expect(rows).toContain("│   └── rss.xml");
    expect(rows).toContain("└── notes/");
    expect(rows.at(-1)).toBe("5 directories, 7 files");
  });

  it("uses singular words and handles a lone file", () => {
    const feeds = lookup(root, ["feeds"]);
    expect(feeds && text(treeLines(feeds, "feeds")).at(-1)).toBe(
      "0 directories, 1 file"
    );
    const one = treeLines(
      {
        type: "dir",
        name: "x",
        children: [{ type: "dir", name: "y", children: [] }],
      },
      "x"
    );
    expect(text(one).at(-1)).toBe("1 directory, 0 files");
    const post = lookup(root, ["writing", "hello-world"]);
    expect(post && text(treeLines(post, "hello-world.md"))).toEqual([
      "hello-world.md",
      "",
      "0 directories, 1 file",
    ]);
  });
});

describe("findNode", () => {
  it("finds a path, and a bare name in any folder", () => {
    expect(findNode(root, "~", "writing/hello-world")?.segments).toEqual([
      "writing",
      "hello-world",
    ]);
    expect(findNode(root, "~/pages", "now")?.node.name).toBe("now.md");
    expect(findNode(root, "~/pages", "hello-world")?.node.name).toBe(
      "hello-world.md"
    );
    expect(findNode(root, "~", "writing")?.node.type).toBe("dir");
  });

  it("does not look for a path with a slash in other folders", () => {
    expect(findNode(root, "~", "pages/hello-world")).toBeUndefined();
    expect(findNode(root, "~", "ghost")).toBeUndefined();
  });
});

describe("entriesFor", () => {
  it("lists a folder by prefix, relative to the current one", () => {
    expect(entriesFor(root, "~", "pages/")).toEqual([
      { name: "now.md", dir: false },
      { name: "work.md", dir: false },
    ]);
    expect(entriesFor(root, "~/pages", "")).toHaveLength(2);
    expect(entriesFor(root, "~", "").map((entry) => entry.dir)).toEqual([
      true,
      true,
      true,
      true,
      true,
    ]);
  });

  it("is empty for a file or a missing folder", () => {
    expect(entriesFor(root, "~", "pages/now.md/")).toEqual([]);
    expect(entriesFor(root, "~", "nope/")).toEqual([]);
  });
});

describe("listEntries", () => {
  it("lays out a mixed list", () => {
    const pages = lookup(root, ["pages"]);
    const files = pages?.type === "dir" ? pages.children : [];
    expect(text(listEntries(files, false, 80))).toEqual(["now.md  work.md"]);
    expect(text(listEntries(files, false, 0))).toEqual(["now.md", "work.md"]);
  });
});
