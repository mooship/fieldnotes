import { describe, expect, it } from "vitest";
import {
  compileGrep,
  cutLine,
  grepLines,
  headLines,
  parseFieldList,
  sortLines,
  tailLines,
  translate,
  uniqLines,
  wordCounts,
} from "./terminal-text";

describe("grep", () => {
  const lines = ["Dinosaur facts", "nothing here", "a dinosaur again", "DINO"];

  it("compiles a pattern, optionally ignoring case", () => {
    expect(compileGrep("dino", false)?.test("dino")).toBe(true);
    expect(compileGrep("dino", false)?.test("DINO")).toBe(false);
    expect(compileGrep("dino", true)?.test("DINO")).toBe(true);
  });

  it("returns nothing for an invalid pattern", () => {
    expect(compileGrep("(", false)).toBeUndefined();
  });

  it("finds matching lines with their numbers and match ranges", () => {
    const regex = compileGrep("dinosaur", true);
    expect(regex && grepLines(lines, regex, false)).toEqual([
      { number: 1, text: "Dinosaur facts", ranges: [[0, 8]] },
      { number: 3, text: "a dinosaur again", ranges: [[2, 10]] },
    ]);
  });

  it("finds every match on a line, and skips empty matches", () => {
    const regex = compileGrep("a|b*", false);
    const hits = regex && grepLines(["aXa"], regex, false);
    expect(hits?.[0].ranges).toEqual([
      [0, 1],
      [2, 3],
    ]);
  });

  it("inverts the match and then has no ranges", () => {
    const regex = compileGrep("dino", true);
    expect(regex && grepLines(lines, regex, true)).toEqual([
      { number: 2, text: "nothing here", ranges: [] },
    ]);
  });

  it("is not thrown off by a regular expression that remembers its position", () => {
    const regex = compileGrep("a", false);
    expect(regex && grepLines(["a", "a", "a"], regex, false)).toHaveLength(3);
  });
});

describe("wordCounts", () => {
  it("counts lines, words and bytes the way wc does", () => {
    expect(wordCounts(["one two", "", "three"])).toEqual({
      lines: 3,
      words: 3,
      bytes: 15,
    });
  });

  it("counts bytes, not characters", () => {
    expect(wordCounts(["é"]).bytes).toBe(3);
  });

  it("counts nothing for no lines", () => {
    expect(wordCounts([])).toEqual({ lines: 0, words: 0, bytes: 0 });
  });
});

describe("head and tail", () => {
  const lines = ["1", "2", "3", "4", "5"];

  it("takes lines from the start or the end", () => {
    expect(headLines(lines, 2)).toEqual(["1", "2"]);
    expect(tailLines(lines, 2)).toEqual(["4", "5"]);
  });

  it("copes with a count past the end or of zero", () => {
    expect(headLines(lines, 99)).toEqual(lines);
    expect(tailLines(lines, 99)).toEqual(lines);
    expect(headLines(lines, 0)).toEqual([]);
    expect(tailLines(lines, 0)).toEqual([]);
  });
});

describe("sortLines", () => {
  it("sorts text, in reverse, uniquely, and by number", () => {
    expect(sortLines(["b", "a", "c", "a"], {})).toEqual(["a", "a", "b", "c"]);
    expect(sortLines(["b", "a", "c"], { reverse: true })).toEqual([
      "c",
      "b",
      "a",
    ]);
    expect(sortLines(["b", "a", "b"], { unique: true })).toEqual(["a", "b"]);
    expect(sortLines(["10", "9", "x", "100"], { numeric: true })).toEqual([
      "x",
      "9",
      "10",
      "100",
    ]);
  });

  it("keeps the order of equal numbers and reads a leading number", () => {
    expect(sortLines(["2 b", "2 a", "1"], { numeric: true })).toEqual([
      "1",
      "2 b",
      "2 a",
    ]);
  });

  it("does not change the list it is given", () => {
    const original = ["b", "a"];
    sortLines(original, {});
    expect(original).toEqual(["b", "a"]);
  });
});

describe("uniqLines", () => {
  it("collapses repeats next to each other", () => {
    expect(uniqLines(["a", "a", "b", "a"], false)).toEqual(["a", "b", "a"]);
  });

  it("counts them on request", () => {
    expect(uniqLines(["a", "a", "b"], true)).toEqual(["   2 a", "   1 b"]);
  });

  it("handles no lines", () => {
    expect(uniqLines([], false)).toEqual([]);
  });
});

describe("cut", () => {
  it("parses a field list of numbers and ranges", () => {
    expect(parseFieldList("1,3-4")).toEqual([
      [1, 1],
      [3, 4],
    ]);
    expect(parseFieldList("2-")).toEqual([[2, Number.POSITIVE_INFINITY]]);
    expect(parseFieldList("-2")).toEqual([[1, 2]]);
  });

  it("rejects a field list that is not one", () => {
    for (const bad of ["", "a", "0", "1,,2", "3-1", "-"]) {
      expect(parseFieldList(bad)).toBeUndefined();
    }
  });

  it("picks fields by delimiter and joins them back", () => {
    const fields = parseFieldList("1,3") ?? [];
    expect(cutLine("a:b:c:d", ":", fields)).toBe("a:c");
    expect(cutLine("a:b", ":", parseFieldList("2-") ?? [])).toBe("b");
  });

  it("prints a line with no delimiter whole", () => {
    expect(cutLine("plain", ":", parseFieldList("2") ?? [])).toBe("plain");
  });

  it("gives an empty string for a field that is not there", () => {
    expect(cutLine("a:b", ":", parseFieldList("5") ?? [])).toBe("");
  });
});

describe("translate", () => {
  it("maps characters, with ranges", () => {
    expect(translate("hello", "a-z", "A-Z", false)).toBe("HELLO");
    expect(translate("abc", "abc", "x", false)).toBe("xxx");
    expect(translate("a-b", "-", "_", false)).toBe("a_b");
  });

  it("knows the upper and lower classes", () => {
    expect(translate("Hello", "[:lower:]", "[:upper:]", false)).toBe("HELLO");
    expect(translate("Hello", "[:upper:]", "[:lower:]", false)).toBe("hello");
  });

  it("deletes characters", () => {
    expect(translate("a1b2", "0-9", "", true)).toBe("ab");
    expect(translate("hello", "l", "", true)).toBe("heo");
  });

  it("leaves text alone when nothing maps or there is nothing to map to", () => {
    expect(translate("abc", "x", "y", false)).toBe("abc");
    expect(translate("abc", "abc", "", false)).toBe("abc");
  });

  it("treats a trailing dash and a lone class as plain characters", () => {
    expect(translate("a-", "a-", "bc", false)).toBe("bc");
    expect(translate("a", "[:nope:]", "x", false)).toBe("a");
  });
});
