import { describe, expect, it } from "vitest";
import { type FileEntry, sortFiles } from "./explorer";

const files: FileEntry[] = [
  { name: "b.md", date: "2026-02-01", minutes: 3 },
  { name: "a.md", date: "2026-03-01", minutes: 9 },
  { name: "c.md", date: "2026-01-01", minutes: 1 },
];

describe("sortFiles", () => {
  it("sorts by name, ascending", () => {
    expect(sortFiles(files, "name").map((f) => f.name)).toEqual([
      "a.md",
      "b.md",
      "c.md",
    ]);
  });

  it("sorts by date, newest first", () => {
    expect(sortFiles(files, "date").map((f) => f.name)).toEqual([
      "a.md",
      "b.md",
      "c.md",
    ]);
  });

  it("sorts by length, longest first", () => {
    expect(sortFiles(files, "length").map((f) => f.name)).toEqual([
      "a.md",
      "b.md",
      "c.md",
    ]);
  });

  it("does not change the input", () => {
    const copy = [...files];
    sortFiles(files, "name");
    expect(files).toEqual(copy);
  });
});
