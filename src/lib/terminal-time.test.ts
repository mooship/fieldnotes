import { describe, expect, it } from "vitest";
import { formatDateTime, formatDuration } from "./terminal-time";

describe("formatDuration", () => {
  it("uses seconds, minutes and hours", () => {
    expect(formatDuration(-5)).toBe("0 s");
    expect(formatDuration(42_900)).toBe("42 s");
    expect(formatDuration(125_000)).toBe("2 min 5 s");
    expect(formatDuration(3_900_000)).toBe("1 h 5 min");
  });
});

describe("formatDateTime", () => {
  it("prints the weekday, date and UTC time", () => {
    expect(formatDateTime(Date.UTC(2026, 11, 6, 9, 3, 7))).toBe(
      "Sun 6 Dec 2026 09:03:07 UTC"
    );
  });
});
