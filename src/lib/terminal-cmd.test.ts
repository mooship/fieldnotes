import { describe, expect, it } from "vitest";
import { ctx, shell, texts } from "../__mocks__/terminal-fixture";
import {
  changeDir,
  done,
  fail,
  finish,
  readLines,
  splitFlags,
  splitText,
  usage,
  vfsMessage,
} from "./terminal-cmd";
import { buildFs, type FileNode, findFile } from "./terminal-fs";
import { lineText } from "./terminal-output";

describe("results", () => {
  it("builds a plain success, with or without an action", () => {
    expect(done()).toEqual({ out: [], err: [], status: 0 });
    expect(done([], { type: "clear" }).action).toEqual({ type: "clear" });
  });

  it("builds a failure with a status and error lines", () => {
    const result = fail("nope", 3);
    expect(result.status).toBe(3);
    expect(result.err.map(lineText)).toEqual(["nope"]);
    expect(result.err[0][0].style).toBe("error");
    expect(fail("x").status).toBe(1);
  });

  it("only fails when there are messages", () => {
    expect(finish([], []).status).toBe(0);
    expect(finish([], ["a", "b"], 2).err).toHaveLength(2);
    expect(finish([], ["a"], 2).status).toBe(2);
    expect(finish([], [], 1, { type: "exit" }).action).toEqual({
      type: "exit",
    });
  });

  it("prints usage as plain output with status 2", () => {
    const result = usage("Usage: x");
    expect(result.out.map(lineText)).toEqual(["Usage: x"]);
    expect(result.status).toBe(2);
  });
});

describe("vfsMessage", () => {
  it("has a shell-like sentence for every kind of failure", () => {
    expect(vfsMessage("denied")).toBe("Permission denied");
    expect(vfsMessage("missing")).toBe("No such file or directory");
    expect(vfsMessage("busy")).toBe("Device or resource busy");
    expect(vfsMessage("full")).toBe("No space left on device");
  });
});

describe("splitText", () => {
  it("splits on newlines, ignoring one at the end", () => {
    expect(splitText("a\nb")).toEqual(["a", "b"]);
    expect(splitText("a\nb\n")).toEqual(["a", "b"]);
    expect(splitText("a\n\n")).toEqual(["a", ""]);
    expect(splitText("")).toEqual([]);
  });
});

describe("splitFlags", () => {
  it("separates bundled flags from the other words", () => {
    const { flags, rest } = splitFlags(["-al", "x", "-r", "y", "-", "--long"]);
    expect([...flags].sort()).toEqual(["a", "l", "r"]);
    expect(rest).toEqual(["x", "y", "-", "--long"]);
  });
});

describe("changeDir", () => {
  it("moves the folder and keeps PWD and OLDPWD in step", () => {
    const { session } = shell();
    changeDir(session, "~/writing");
    expect(session.cwd).toBe("~/writing");
    expect(session.oldCwd).toBe("~");
    expect(session.vars.PWD).toBe("/home/visitor/writing");
    expect(session.vars.OLDPWD).toBe("/home/visitor");
  });
});

describe("readLines", () => {
  const root = buildFs(ctx, undefined, texts);
  const post = findFile(root, "hello-world") as FileNode;
  const unloaded = findFile(buildFs(ctx), "hello-world") as FileNode;

  it("reads a file as lines", () => {
    expect(readLines("cat", "x", post)).toEqual({
      lines: [
        "Hello world",
        "1 Jan 2026",
        "",
        "A first post about Dinosaurs.",
        "Second line.",
        "Third line.",
      ],
    });
  });

  it("explains a missing file, a folder and an unloaded post", () => {
    expect(readLines("cat", "x", undefined)).toEqual({
      error: "cat: x: No such file or directory",
    });
    expect(readLines("cat", "x", { type: "dir" })).toEqual({
      error: "cat: x: Is a directory",
    });
    expect(readLines("cat", "x", unloaded)).toEqual({
      error: "cat: x: could not load the post text, try again",
    });
  });
});
