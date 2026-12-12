import { describe, expect, it } from "vitest";
import {
  CREATURE_STAGES,
  creatureStage,
  normalisePath,
  PAGES_KEY,
  parsePages,
  recordPage,
} from "./creature";

describe("normalisePath", () => {
  it("drops a trailing slash, a Markdown suffix and letter case", () => {
    expect(normalisePath("/Blog/")).toBe("/blog");
    expect(normalisePath("/now.md")).toBe("/now");
  });

  it("keeps the home page as a slash", () => {
    expect(normalisePath("/")).toBe("/");
    expect(normalisePath("")).toBe("/");
  });
});

describe("parsePages", () => {
  it("reads nothing from an empty value", () => {
    expect(parsePages(null).size).toBe(0);
    expect(parsePages("").size).toBe(0);
  });

  it("ignores anything that is not a path", () => {
    expect([...parsePages("/a,junk,/b")]).toEqual(["/a", "/b"]);
  });
});

describe("recordPage", () => {
  it("adds a page once", () => {
    const once = recordPage(null, "/now");
    expect(recordPage(once, "/now/")).toBe("/now");
  });

  it("keeps pages sorted", () => {
    expect(recordPage("/now", "/blog")).toBe("/blog,/now");
  });

  it("stops growing past the last stage's need", () => {
    let raw: string | null = null;
    for (let i = 0; i < 80; i++) raw = recordPage(raw, `/p${i}`);
    expect(parsePages(raw).size).toBe(50);
  });
});

describe("creatureStage", () => {
  it("starts as the first stage, even with no pages", () => {
    expect(creatureStage(0)).toBe(0);
    expect(creatureStage(1)).toBe(0);
  });

  it("evolves at each stage's page count", () => {
    for (const [index, stage] of CREATURE_STAGES.entries()) {
      expect(creatureStage(stage.pages)).toBe(index);
    }
  });

  it("stays at the last stage", () => {
    expect(creatureStage(500)).toBe(CREATURE_STAGES.length - 1);
  });
});

it("names the stages after Spore's", () => {
  expect(CREATURE_STAGES.map((stage) => stage.name)).toEqual([
    "Cell",
    "Creature",
    "Tribe",
    "Civilization",
    "Space",
  ]);
});

it("stores pages under one key", () => {
  expect(PAGES_KEY).toBe("creature-pages");
});
