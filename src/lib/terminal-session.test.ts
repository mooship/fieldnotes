import { describe, expect, it } from "vitest";
import {
  createSession,
  HOSTNAME,
  MAX_VARIABLE_VALUE,
  MAX_VARIABLES_TOTAL,
  SHELL_NAME,
  setVariable,
} from "./terminal-session";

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

describe("setVariable", () => {
  it("stores a value and replaces an old one", () => {
    const vars: Record<string, string> = {};
    expect(setVariable(vars, "A", "1")).toBeUndefined();
    expect(setVariable(vars, "A", "22")).toBeUndefined();
    expect(vars.A).toBe("22");
  });

  it("refuses a value over the single cap and leaves the variable alone", () => {
    const vars: Record<string, string> = { A: "keep" };
    const error = setVariable(vars, "A", "x".repeat(MAX_VARIABLE_VALUE + 1));
    expect(error).toContain("variable too long");
    expect(error).toContain(String(MAX_VARIABLE_VALUE));
    expect(vars.A).toBe("keep");
    expect(
      setVariable(vars, "B", "x".repeat(MAX_VARIABLE_VALUE))
    ).toBeUndefined();
  });

  it("refuses a value that would push the total over the cap", () => {
    const vars: Record<string, string> = {};
    const value = "x".repeat(MAX_VARIABLE_VALUE - 1);
    let index = 0;
    while (setVariable(vars, `V${index}`, value) === undefined) {
      index += 1;
    }
    const total = Object.entries(vars).reduce(
      (sum, [name, text]) => sum + name.length + text.length,
      0
    );
    expect(total).toBeLessThanOrEqual(MAX_VARIABLES_TOTAL);
    expect(vars[`V${index}`]).toBeUndefined();
    expect(setVariable(vars, `V${index}`, value)).toContain(
      "too many variables"
    );
  });

  it("counts a replaced value once, so resetting a variable always fits", () => {
    const vars: Record<string, string> = {
      BIG: "x".repeat(MAX_VARIABLE_VALUE),
    };
    expect(
      setVariable(vars, "BIG", "y".repeat(MAX_VARIABLE_VALUE))
    ).toBeUndefined();
  });
});
