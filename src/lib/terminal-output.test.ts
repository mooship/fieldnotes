import { describe, expect, it } from "vitest";
import {
  blank,
  echoLine,
  lineText,
  plain,
  promptText,
  seg,
  spokenText,
} from "./terminal-output";

describe("terminal output helpers", () => {
  it("builds segments with only the fields that are set", () => {
    expect(seg("a")).toEqual({ text: "a" });
    expect(seg("a", "dir")).toEqual({ text: "a", style: "dir" });
    expect(seg("a", "art", true)).toEqual({
      text: "a",
      style: "art",
      hidden: true,
    });
  });

  it("builds plain and blank lines", () => {
    expect(plain("x")).toEqual([{ text: "x" }]);
    expect(blank()).toEqual([]);
  });

  it("writes the prompt for a directory", () => {
    expect(promptText("~")).toBe("visitor@petrichor:~$");
    expect(promptText("~/writing")).toBe("visitor@petrichor:~/writing$");
  });

  it("echoes a typed command with a hidden prompt", () => {
    const line = echoLine("~", "ls");
    expect(lineText(line)).toBe("visitor@petrichor:~$ ls");
    expect(spokenText(line)).toBe(" ls");
  });
});
