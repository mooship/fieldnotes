import { describe, expect, it } from "vitest";
import {
  bannerLines,
  cowsayLines,
  FORTUNES,
  fortune,
  rainFrames,
  WIDE_BANNER_COLUMNS,
  wrapText,
} from "./terminal-art";
import { lineText, spokenText } from "./terminal-output";

const info = { uptime: "5 s", programs: 4, posts: 12, columns: 80 };

describe("bannerLines", () => {
  it("puts the drawing beside the details on a wide terminal", () => {
    const rows = bannerLines(info).map(lineText);
    expect(rows).toHaveLength(11);
    expect(rows[1]).toContain("/\\");
    expect(rows[1]).toContain("visitor@petrichor");
    expect(rows.join("\n")).toContain("Host     timothybrits.co.za");
    expect(rows.join("\n")).toContain("Uptime   5 s");
    expect(rows.join("\n")).toContain("Stack    Astro on Cloudflare Workers");
    expect(rows.join("\n")).toContain("Programs 4");
    expect(rows.join("\n")).toContain("Posts    12");
  });

  it("stacks the drawing above the details on a narrow terminal", () => {
    const rows = bannerLines({ ...info, columns: WIDE_BANNER_COLUMNS - 1 });
    expect(rows).toHaveLength(1 + 7 + 10);
    expect(lineText(rows[1])).toBe("    /\\    ");
    expect(lineText(rows[8])).toBe("visitor@petrichor");
  });

  it("hides the drawing from assistive technology but keeps a text stand-in", () => {
    for (const columns of [20, 80]) {
      const spoken = bannerLines({ ...info, columns }).map(spokenText);
      expect(spoken[0]).toBe("Petrichor logo, a raindrop.");
      expect(spoken.join("\n")).not.toContain("/\\");
      expect(spoken.join("\n")).not.toContain("█");
    }
  });
});

describe("fortune", () => {
  it("picks by index and wraps around", () => {
    expect(fortune(0)).toBe(FORTUNES[0]);
    expect(fortune(FORTUNES.length + 1)).toBe(FORTUNES[1]);
  });
});

describe("wrapText", () => {
  it("wraps on words and breaks long words", () => {
    expect(wrapText("one two three", 7)).toEqual(["one two", "three"]);
    expect(wrapText("abcdefghij", 4)).toEqual(["abcd", "efgh", "ij"]);
    expect(wrapText("hi abcdefghij", 4)).toEqual(["hi", "abcd", "efgh", "ij"]);
    expect(wrapText("   ", 4)).toEqual([]);
  });
});

describe("cowsayLines", () => {
  it("draws a one-line bubble", () => {
    const rows = cowsayLines("hello", 80).map(lineText);
    expect(rows[0]).toBe(" _______");
    expect(rows[1]).toBe("< hello >");
    expect(rows[2]).toBe(" -------");
    expect(rows).toHaveLength(3 + 6);
  });

  it("draws a bubble that wraps over several lines", () => {
    const rows = cowsayLines("one two three four five six", 18).map(lineText);
    expect(rows[1].startsWith("/ ")).toBe(true);
    expect(rows[2].startsWith("| ")).toBe(true);
    expect(rows[3].startsWith("\\ ")).toBe(true);
  });

  it("says something about rain when given nothing, and speaks only the words", () => {
    const lines = cowsayLines("   ", 80);
    expect(lineText(lines[1])).toContain("petrichor");
    expect(lines.map(spokenText).join("")).toBe("Mm, petrichor.");
  });
});

describe("rainFrames", () => {
  const options = { columns: 30, rows: 6, count: 5, seed: 7 };

  it("is the same for the same seed and different for another", () => {
    const a = rainFrames(options);
    expect(rainFrames(options)).toEqual(a);
    expect(rainFrames({ ...options, seed: 8 })).not.toEqual(a);
  });

  it("makes the requested frames at the requested size", () => {
    const frames = rainFrames(options);
    expect(frames).toHaveLength(5);
    for (const frame of frames) {
      expect(frame).toHaveLength(6);
      expect(frame.every((row) => lineText(row).length === 30)).toBe(true);
      expect(frame.map(lineText).join("")).toMatch(/\|/);
    }
  });

  it("makes drops fall and splash on the last row", () => {
    const frames = rainFrames({ ...options, count: 6 });
    const joined = frames.map((frame) => frame.map(lineText).join(""));
    expect(joined.some((text) => text.includes("."))).toBe(true);
    expect(joined[0]).not.toBe(joined[1]);
  });

  it("clamps the width", () => {
    expect(lineText(rainFrames({ ...options, columns: 2 })[0][0])).toHaveLength(
      12
    );
    expect(
      lineText(rainFrames({ ...options, columns: 500 })[0][0])
    ).toHaveLength(60);
  });
});
