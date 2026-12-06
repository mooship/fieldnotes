import { describe, expect, it } from "vitest";
import {
  buildFs,
  type DirNode,
  fileText,
  lookup,
  type RootNode,
  type TerminalContext,
} from "./terminal-fs";
import {
  copyTree,
  isWritable,
  MAX_ENTRIES,
  MAX_FILE_SIZE,
  MAX_NOTES_SIZE,
  makeDir,
  moveNode,
  remove,
  touch,
  writeFile,
} from "./terminal-vfs";

const ctx: TerminalContext = {
  windows: [{ id: "terminal", description: "Type commands" }],
  pages: [{ name: "now", path: "/now", description: "what I am up to" }],
  posts: [
    {
      slug: "hello",
      title: "Hello",
      date: "1 Jan 2026",
      description: "A first post",
    },
  ],
  feeds: [],
  projects: [],
};

const fresh = (): RootNode => buildFs(ctx, undefined, { hello: "Hello text" });

function names(root: RootNode, segments: string[]): string[] {
  const node = lookup(root, segments);
  return node?.type === "dir" ? node.children.map((child) => child.name) : [];
}

function content(root: RootNode, segments: string[]) {
  const node = lookup(root, segments);
  return node?.type === "file" ? node.content : undefined;
}

describe("isWritable", () => {
  it("allows notes and what is inside it, and nothing else", () => {
    expect(isWritable(["notes"])).toBe(true);
    expect(isWritable(["Notes", "a", "b"])).toBe(true);
    expect(isWritable([])).toBe(false);
    expect(isWritable(["writing", "notes"])).toBe(false);
    expect(isWritable(["notes2"])).toBe(false);
  });
});

describe("writeFile", () => {
  it("creates a file, then replaces and appends to it", () => {
    const root = fresh();
    expect(writeFile(root, ["notes", "a.txt"], "one\n", false)).toBeUndefined();
    expect(content(root, ["notes", "a.txt"])).toBe("one\n");
    expect(writeFile(root, ["notes", "a.txt"], "two\n", true)).toBeUndefined();
    expect(content(root, ["notes", "a.txt"])).toBe("one\ntwo\n");
    expect(writeFile(root, ["notes", "a.txt"], "new", false)).toBeUndefined();
    expect(content(root, ["notes", "a.txt"])).toBe("new");
  });

  it("appends to a file that has no text yet", () => {
    const root = fresh();
    const notes = lookup(root, ["notes"]);
    if (notes?.type === "dir") {
      notes.children.push({
        type: "file",
        name: "bare",
        kind: "note",
        title: "bare",
        date: "",
        info: "",
      });
    }
    expect(writeFile(root, ["notes", "bare"], "x", true)).toBeUndefined();
    expect(content(root, ["notes", "bare"])).toBe("x");
  });

  it("refuses read-only places, folders and missing parents", () => {
    const root = fresh();
    expect(writeFile(root, ["writing", "x"], "t", false)).toBe("denied");
    expect(writeFile(root, ["x"], "t", false)).toBe("denied");
    expect(writeFile(root, [], "t", false)).toBe("is-dir");
    expect(writeFile(root, ["notes"], "t", false)).toBe("is-dir");
    expect(writeFile(root, ["notes", "nope", "x"], "t", false)).toBe("missing");
    expect(writeFile(root, ["pages", "now.md", "x"], "t", false)).toBe(
      "not-dir"
    );
  });

  it("keeps the case of the name", () => {
    const root = fresh();
    writeFile(root, ["notes", "Mixed.TXT"], "x", false);
    expect(names(root, ["notes"])).toEqual(["Mixed.TXT"]);
    expect(writeFile(root, ["notes", "mixed.txt"], "y", false)).toBeUndefined();
    expect(names(root, ["notes"])).toEqual(["Mixed.TXT", "mixed.txt"]);
  });
});

describe("touch", () => {
  it("creates an empty file and leaves an existing one alone", () => {
    const root = fresh();
    expect(touch(root, ["notes", "a"])).toBeUndefined();
    writeFile(root, ["notes", "a"], "keep", false);
    expect(touch(root, ["notes", "a"])).toBeUndefined();
    expect(content(root, ["notes", "a"])).toBe("keep");
    expect(content(root, ["notes", "a"])).toBe("keep");
  });

  it("allows an existing folder and refuses an existing read-only file", () => {
    const root = fresh();
    expect(touch(root, ["writing"])).toBeUndefined();
    expect(touch(root, [])).toBeUndefined();
    expect(touch(root, ["pages", "now.md"])).toBe("denied");
    expect(touch(root, ["writing", "new.md"])).toBe("denied");
    expect(touch(root, ["notes", "no", "x"])).toBe("missing");
  });
});

describe("makeDir", () => {
  it("makes a folder inside notes", () => {
    const root = fresh();
    expect(makeDir(root, ["notes", "a"], false)).toBeUndefined();
    expect(names(root, ["notes"])).toEqual(["a"]);
  });

  it("needs the parent unless parents are asked for", () => {
    const root = fresh();
    expect(makeDir(root, ["notes", "a", "b"], false)).toBe("missing");
    expect(makeDir(root, ["notes", "a", "b"], true)).toBeUndefined();
    expect(names(root, ["notes", "a"])).toEqual(["b"]);
    expect(makeDir(root, ["notes", "a", "c", "d"], true)).toBeUndefined();
  });

  it("reports an existing name, and accepts an existing folder with -p", () => {
    const root = fresh();
    makeDir(root, ["notes", "a"], false);
    expect(makeDir(root, ["notes", "a"], false)).toBe("exists");
    expect(makeDir(root, ["notes", "a"], true)).toBeUndefined();
    expect(makeDir(root, ["writing"], false)).toBe("exists");
    expect(makeDir(root, [], false)).toBe("exists");
    writeFile(root, ["notes", "f"], "x", false);
    expect(makeDir(root, ["notes", "f"], true)).toBe("exists");
    expect(makeDir(root, ["notes", "f", "x"], true)).toBe("not-dir");
  });

  it("refuses read-only places", () => {
    const root = fresh();
    expect(makeDir(root, ["writing", "x"], false)).toBe("denied");
    expect(makeDir(root, ["writing", "x"], true)).toBe("denied");
    expect(makeDir(root, ["nope"], false)).toBe("denied");
    expect(makeDir(root, ["nope", "x"], false)).toBe("missing");
    expect(makeDir(root, ["pages", "now.md", "x"], false)).toBe("not-dir");
  });
});

describe("remove", () => {
  it("removes a file, and a folder only with recursive", () => {
    const root = fresh();
    makeDir(root, ["notes", "a"], false);
    writeFile(root, ["notes", "a", "f"], "x", false);
    writeFile(root, ["notes", "g"], "x", false);
    expect(remove(root, ["notes", "g"], false)).toBeUndefined();
    expect(remove(root, ["notes", "a"], false)).toBe("is-dir");
    expect(remove(root, ["notes", "a"], true)).toBeUndefined();
    expect(names(root, ["notes"])).toEqual([]);
  });

  it("refuses read-only paths, the notes folder itself and missing names", () => {
    const root = fresh();
    expect(remove(root, ["writing", "hello.md"], false)).toBe("denied");
    expect(remove(root, [], true)).toBe("denied");
    expect(remove(root, ["notes"], true)).toBe("busy");
    expect(remove(root, ["notes", "nope"], false)).toBe("missing");
    expect(remove(root, ["notes", "no", "x"], false)).toBe("missing");
  });
});

describe("copyTree", () => {
  it("copies a post's text into a note", () => {
    const root = fresh();
    const post = lookup(root, ["writing", "hello"]);
    expect(post?.type).toBe("file");
    if (post?.type === "file") {
      expect(
        copyTree(
          root,
          post,
          ["writing", "hello.md"],
          ["notes", "h.md"],
          fileText
        )
      ).toBeUndefined();
    }
    expect(content(root, ["notes", "h.md"])).toBe("Hello text");
  });

  it("copies a folder and everything in it", () => {
    const root = fresh();
    makeDir(root, ["notes", "a", "b"], true);
    writeFile(root, ["notes", "a", "f"], "x", false);
    writeFile(root, ["notes", "a", "b", "g"], "y", false);
    const source = lookup(root, ["notes", "a"]);
    expect(source).toBeDefined();
    if (source) {
      expect(
        copyTree(root, source, ["notes", "a"], ["notes", "c"], fileText)
      ).toBeUndefined();
    }
    expect(names(root, ["notes", "c"])).toEqual(["b", "f"]);
    expect(content(root, ["notes", "c", "b", "g"])).toBe("y");
  });

  it("refuses to copy a folder into itself", () => {
    const root = fresh();
    makeDir(root, ["notes", "a"], false);
    const source = lookup(root, ["notes", "a"]);
    if (source) {
      expect(
        copyTree(
          root,
          source,
          ["notes", "a"],
          ["notes", "a", "inner"],
          fileText
        )
      ).toBe("into-self");
    }
  });

  it("reports a file with no text, an existing target and a read-only target", () => {
    const root = fresh();
    const loading = buildFs(ctx);
    const post = lookup(loading, ["writing", "hello"]);
    if (post?.type === "file") {
      expect(
        copyTree(root, post, ["writing", "hello.md"], ["notes", "h"], fileText)
      ).toBe("unreadable");
    }
    makeDir(root, ["notes", "a"], false);
    const source = lookup(root, ["notes", "a"]);
    if (source) {
      expect(
        copyTree(root, source, ["notes", "a"], ["notes", "a"], fileText)
      ).toBe("into-self");
      makeDir(root, ["notes", "b"], false);
      expect(
        copyTree(root, source, ["notes", "a"], ["notes", "b"], fileText)
      ).toBe("exists");
    }
    const folder = lookup(root, ["notes", "a"]);
    writeFile(root, ["notes", "a", "x"], "1", false);
    if (folder) {
      expect(
        copyTree(root, folder, ["notes", "a"], ["writing", "z"], fileText)
      ).toBe("denied");
      makeDir(root, ["notes", "d"], false);
      writeFile(root, ["notes", "d", "x"], "old", false);
      expect(
        copyTree(root, folder, ["notes", "a"], ["notes", "d", "y"], fileText)
      ).toBeUndefined();
    }
  });

  it("stops at the first child that fails", () => {
    const root = fresh();
    makeDir(root, ["notes", "a", "sub"], true);
    writeFile(root, ["notes", "a", "f"], "1", false);
    const folder = lookup(root, ["notes", "a"]);
    if (folder) {
      expect(
        copyTree(root, folder, ["notes", "a"], ["pages", "x"], fileText)
      ).toBe("denied");
      expect(
        copyTree(root, folder, ["notes", "a"], ["notes", "p"], () => undefined)
      ).toBe("unreadable");
    }
  });
});

describe("moveNode", () => {
  it("renames a file and moves one into a folder", () => {
    const root = fresh();
    writeFile(root, ["notes", "a"], "x", false);
    makeDir(root, ["notes", "d"], false);
    expect(moveNode(root, ["notes", "a"], ["notes", "b"])).toBeUndefined();
    expect(names(root, ["notes"])).toEqual(["d", "b"]);
    expect(moveNode(root, ["notes", "b"], ["notes", "d", "b"])).toBeUndefined();
    expect(content(root, ["notes", "d", "b"])).toBe("x");
  });

  it("replaces a file that is in the way but not a folder", () => {
    const root = fresh();
    writeFile(root, ["notes", "a"], "new", false);
    writeFile(root, ["notes", "b"], "old", false);
    makeDir(root, ["notes", "d"], false);
    expect(moveNode(root, ["notes", "a"], ["notes", "b"])).toBeUndefined();
    expect(content(root, ["notes", "b"])).toBe("new");
    expect(names(root, ["notes"])).toEqual(["d", "b"]);
    expect(moveNode(root, ["notes", "b"], ["notes", "d"])).toBe("exists");
  });

  it("refuses read-only sources and targets, notes itself and loops", () => {
    const root = fresh();
    writeFile(root, ["notes", "a"], "x", false);
    makeDir(root, ["notes", "d"], false);
    expect(moveNode(root, ["writing", "hello"], ["notes", "x"])).toBe("denied");
    expect(moveNode(root, ["notes"], ["notes", "x"])).toBe("busy");
    expect(moveNode(root, ["notes", "a"], ["pages", "a"])).toBe("denied");
    expect(moveNode(root, ["notes", "d"], ["notes", "d", "e"])).toBe(
      "into-self"
    );
    expect(moveNode(root, ["notes", "zz"], ["notes", "b"])).toBe("missing");
    expect(moveNode(root, ["notes", "no", "zz"], ["notes", "b"])).toBe(
      "missing"
    );
    expect(moveNode(root, ["notes", "a"], ["notes", "no", "b"])).toBe(
      "missing"
    );
  });
});

describe("size limits", () => {
  const big = (size: number) => "x".repeat(size);
  const fill = (root: RootNode, count: number, dir = ["notes"]) => {
    for (let i = 0; i < count; i += 1) {
      expect(touch(root, [...dir, `f${i}`])).toBeUndefined();
    }
  };

  it("refuses a file past the per-file cap and leaves it as it was", () => {
    const root = fresh();
    expect(
      writeFile(root, ["notes", "a"], big(MAX_FILE_SIZE), false)
    ).toBeUndefined();
    expect(writeFile(root, ["notes", "a"], "y", true)).toBe("full");
    expect(content(root, ["notes", "a"])).toBe(big(MAX_FILE_SIZE));
    expect(writeFile(root, ["notes", "b"], big(MAX_FILE_SIZE + 1), false)).toBe(
      "full"
    );
    expect(names(root, ["notes"])).toEqual(["a"]);
  });

  it("refuses a write that would take the notes folder past its total", () => {
    const root = fresh();
    const files = MAX_NOTES_SIZE / MAX_FILE_SIZE;
    for (let i = 0; i < files; i += 1) {
      expect(
        writeFile(root, ["notes", `f${i}`], big(MAX_FILE_SIZE), false)
      ).toBeUndefined();
    }
    expect(writeFile(root, ["notes", "more"], "x", false)).toBe("full");
    expect(names(root, ["notes"])).toHaveLength(files);
    expect(writeFile(root, ["notes", "f0"], "short", false)).toBeUndefined();
    expect(writeFile(root, ["notes", "more"], "x", false)).toBeUndefined();
  });

  it("counts text in nested folders and a file with no text as empty", () => {
    const root = fresh();
    makeDir(root, ["notes", "d"], false);
    const notes = lookup(root, ["notes"]);
    if (notes?.type === "dir") {
      notes.children.push({
        type: "file",
        name: "bare",
        kind: "note",
        title: "bare",
        date: "",
        info: "",
      });
    }
    for (let i = 0; i < MAX_NOTES_SIZE / MAX_FILE_SIZE; i += 1) {
      writeFile(root, ["notes", "d", `f${i}`], big(MAX_FILE_SIZE), false);
    }
    expect(writeFile(root, ["notes", "a"], "x", false)).toBe("full");
  });

  it("refuses new entries past the entry cap, but not changes to old ones", () => {
    const root = fresh();
    fill(root, MAX_ENTRIES);
    expect(touch(root, ["notes", "extra"])).toBe("full");
    expect(makeDir(root, ["notes", "d"], false)).toBe("full");
    expect(writeFile(root, ["notes", "f0"], "ok", false)).toBeUndefined();
    expect(remove(root, ["notes", "f1"], false)).toBeUndefined();
    expect(touch(root, ["notes", "extra"])).toBeUndefined();
  });

  it("counts every folder mkdir -p would create before making any", () => {
    const root = fresh();
    fill(root, MAX_ENTRIES - 1);
    expect(makeDir(root, ["notes", "a", "b", "c"], true)).toBe("full");
    expect(names(root, ["notes"])).toHaveLength(MAX_ENTRIES - 1);
    expect(makeDir(root, ["notes", "a"], true)).toBeUndefined();
  });

  it("counts entries inside folders, and a copy stops at the cap", () => {
    const root = fresh();
    makeDir(root, ["notes", "d"], false);
    fill(root, MAX_ENTRIES - 2, ["notes", "d"]);
    const source = lookup(root, ["notes", "d"]);
    expect(source).toBeDefined();
    expect(
      copyTree(
        root,
        source as DirNode,
        ["notes", "d"],
        ["notes", "e"],
        () => ""
      )
    ).toBe("full");
    expect(touch(root, ["notes", "extra"])).toBe("full");
  });
});
