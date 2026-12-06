import { describe, expect, it } from "vitest";
import { createSession, HOSTNAME, SHELL_NAME } from "./terminal-session";

describe("createSession", () => {
  it("starts at home with the usual variables and nothing remembered", () => {
    const session = createSession();
    expect(session.cwd).toBe("~");
    expect(session.history).toEqual([]);
    expect(session.aliases).toEqual({});
    expect(session.status).toBe(0);
    expect(session.texts).toBeUndefined();
    expect(session.oldCwd).toBeUndefined();
    expect(session.vars).toMatchObject({
      HOME: "/home/visitor",
      USER: "visitor",
      HOSTNAME,
      PWD: "/home/visitor",
    });
    expect(session.notes).toEqual({ type: "dir", name: "notes", children: [] });
  });

  it("gives every session its own state", () => {
    const first = createSession();
    const second = createSession();
    first.vars.X = "1";
    first.notes.children.push({
      type: "dir",
      name: "x",
      children: [],
    });
    expect(second.vars.X).toBeUndefined();
    expect(second.notes.children).toEqual([]);
  });

  it("names the shell", () => {
    expect(SHELL_NAME).toBe("psh");
  });
});
