import { describe, expect, it } from "vitest";
import {
  ageText,
  MICO_BIRTH_YEAR,
  micoAge,
  micoCommand,
  petCount,
} from "./terminal-mico";
import { lineText } from "./terminal-output";

const text = (input: string, history: string[] = [], year = 2026) =>
  (micoCommand(input, history, year) ?? []).map(lineText).join("\n");

describe("micoAge", () => {
  it("counts from the stored year", () => {
    expect(MICO_BIRTH_YEAR).toBe(2019);
    expect(micoAge(2026)).toBe(7);
    expect(micoAge(2027)).toBe(8);
  });

  it("is never negative", () => {
    expect(micoAge(2010)).toBe(0);
    expect(micoAge(2019)).toBe(0);
  });
});

describe("ageText", () => {
  it("says about N years, singular and plural", () => {
    expect(ageText(2026)).toBe("about 7 years old");
    expect(ageText(2020)).toBe("about 1 year old");
  });

  it("says less than a year for a new or impossible year", () => {
    expect(ageText(2019)).toBe("less than a year old");
    expect(ageText(1999)).toBe("less than a year old");
  });
});

describe("petCount", () => {
  it("counts pets in any case and spacing, and is at least one", () => {
    expect(petCount([])).toBe(1);
    expect(petCount(["ls", "pet mico"])).toBe(1);
    expect(petCount(["Pet  Mico", "ls", "pet mico", "PET MICO"])).toBe(3);
  });
});

describe("the profile", () => {
  it("draws Mico and tells the facts in the owner's voice", () => {
    const out = text("mico");
    expect(out).toContain("Mico");
    expect(out).toContain("about 7 years old");
    expect(out).toContain("Pekingese");
    expect(out).toContain("Maltese");
    expect(out).toContain("rescue");
    expect(out).toContain("chill");
    expect(out).toContain("attention");
    expect(out).toContain("couches and beds");
  });

  it("moves with the year", () => {
    expect(text("mico", [], 2027)).toContain("about 8 years old");
  });

  it("keeps the art narrow enough for a phone", () => {
    for (const input of ["mico", "sit", "bed"]) {
      for (const line of micoCommand(input, [], 2026) ?? []) {
        if (line[0]?.style === "art") {
          expect(lineText(line).length).toBeLessThanOrEqual(30);
        }
      }
    }
  });
});

describe("pet mico", () => {
  it("wags first, then leans in, then sighs", () => {
    expect(text("pet mico", ["pet mico"])).toContain("tail");
    expect(text("pet mico", ["pet mico", "pet mico"])).toContain(
      "leans into it"
    );
    expect(text("pet mico", Array(3).fill("pet mico"))).toContain(
      "sighs happily"
    );
  });

  it("keeps going once the list runs out", () => {
    const many = Array(9).fill("pet mico");
    expect(text("pet mico", many)).toBe(
      text("pet mico", Array(4).fill("pet mico"))
    );
    expect(text("pet mico", many)).not.toBe("");
  });

  it("only knows Mico", () => {
    expect(text("pet dog")).toBe("");
    expect(micoCommand("pet", [], 2026)).toBeUndefined();
  });
});

describe("couch, bed, treat and good boy", () => {
  it("draws the couch for sit and couch", () => {
    expect(text("sit")).toBe(text("couch"));
    expect(text("sit")).toContain("couch");
    expect(text("sit").length).toBeGreaterThan(40);
  });

  it("draws the bed", () => {
    expect(text("bed")).toContain("bed");
    expect(text("bed")).not.toBe(text("sit"));
  });

  it("answers warmly", () => {
    expect(text("treat")).toContain("treat");
    expect(text("good boy")).toContain("best");
  });

  it("ignores everything else", () => {
    expect(micoCommand("ls", [], 2026)).toBeUndefined();
    expect(micoCommand("", [], 2026)).toBeUndefined();
  });
});
