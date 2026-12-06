import { describe, expect, it } from "vitest";
import { expandHistory } from "./terminal-history";

const history = ["ls writing", "cat now", "grep -i rain writing/*"];

function expand(line: string, past = history) {
  return expandHistory(line, past);
}

describe("expandHistory", () => {
  it("leaves a line without a bang alone", () => {
    expect(expand("ls pages")).toEqual({
      ok: true,
      line: "ls pages",
      changed: false,
    });
  });

  it("repeats the last command with !!", () => {
    expect(expand("!!")).toEqual({
      ok: true,
      line: "grep -i rain writing/*",
      changed: true,
    });
  });

  it("works inside a longer line, such as sudo !!", () => {
    expect(expand("sudo !! | wc -l")).toEqual({
      ok: true,
      line: "sudo grep -i rain writing/* | wc -l",
      changed: true,
    });
  });

  it("repeats a command by number, counting from the start", () => {
    expect(expand("!1")).toMatchObject({ line: "ls writing" });
    expect(expand("!3")).toMatchObject({ line: "grep -i rain writing/*" });
  });

  it("repeats a command counting back from the end", () => {
    expect(expand("!-1")).toMatchObject({ line: "grep -i rain writing/*" });
    expect(expand("!-3")).toMatchObject({ line: "ls writing" });
  });

  it("repeats the latest command that starts with some text", () => {
    expect(expand("!ca")).toMatchObject({ line: "cat now" });
    expect(expand("!l")).toMatchObject({ line: "ls writing" });
  });

  it("expands several events in one line", () => {
    expect(expand("!1; !2")).toMatchObject({ line: "ls writing; cat now" });
  });

  it("reports an event that does not exist", () => {
    for (const line of ["!9", "!0", "!-9", "!zzz"]) {
      expect(expand(line)).toEqual({
        ok: false,
        error: `${line.slice(1) ? line : "!"}: event not found`,
      });
    }
    expect(expand("!!", [])).toEqual({
      ok: false,
      error: "!!: event not found",
    });
  });

  it("leaves a bang that starts nothing", () => {
    for (const line of [
      "echo hi!",
      "echo ! x",
      "echo !",
      "echo !=",
      "echo !(",
    ]) {
      expect(expand(line)).toMatchObject({ line, changed: false });
    }
  });

  it("does not expand inside single quotes or after a backslash", () => {
    expect(expand("echo '!!'")).toMatchObject({
      line: "echo '!!'",
      changed: false,
    });
    expect(expand("echo \\!!")).toMatchObject({
      line: "echo \\!!",
      changed: false,
    });
    expect(expand("echo '!!' !!")).toMatchObject({
      line: "echo '!!' grep -i rain writing/*",
    });
  });

  it("does expand inside double quotes, as a real shell does", () => {
    expect(expand('echo "!1"')).toMatchObject({ line: 'echo "ls writing"' });
  });
});
