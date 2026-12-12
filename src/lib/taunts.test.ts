import { describe, expect, it } from "vitest";
import { stepDigits, TAUNTS, tauntFor } from "./taunts";

describe("stepDigits", () => {
  it("appends a digit to the buffer", () => {
    expect(stepDigits("", "1")).toBe("1");
    expect(stepDigits("1", "1")).toBe("11");
  });

  it("keeps only the last two digits", () => {
    expect(stepDigits("11", "4")).toBe("14");
  });

  it("clears the buffer on any other key", () => {
    expect(stepDigits("1", "a")).toBe("");
    expect(stepDigits("1", "Enter")).toBe("");
  });
});

describe("tauntFor", () => {
  it("finds the reaction for a known number", () => {
    expect(tauntFor("11")).toBe(TAUNTS[11]);
    expect(tauntFor("3")).toBe(TAUNTS[3]);
  });

  it("returns undefined for an unknown number or an empty buffer", () => {
    expect(tauntFor("99")).toBeUndefined();
    expect(tauntFor("")).toBeUndefined();
  });

  it("reads a leading zero as the plain number", () => {
    expect(tauntFor("03")).toBe(TAUNTS[3]);
  });

  it("keeps every reaction short", () => {
    for (const line of Object.values(TAUNTS)) {
      expect(line.length).toBeLessThanOrEqual(80);
    }
  });
});
