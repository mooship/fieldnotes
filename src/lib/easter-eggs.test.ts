import { beforeEach, describe, expect, it } from "vitest";
import {
  advanceSequence,
  BELLA_LINE,
  CHEATS,
  chickenWalks,
  countUp,
  formatSimoleons,
  grumpyLine,
  HK_LINES,
  hkLine,
  incrementSessionCount,
  isJacarandaSeason,
  isTypingTarget,
  KONAMI,
  PETAL_PASS_SECONDS,
  POKE_WINDOW_MS,
  POKES_TO_GRUMBLE,
  petal,
  pickMessage,
  rareMissingLine,
  recordPoke,
} from "./easter-eggs";

beforeEach(() => {
  sessionStorage.clear();
});

describe("incrementSessionCount", () => {
  it("starts at 1 for a key with no stored count", () => {
    expect(incrementSessionCount("test-key")).toBe(1);
  });

  it("increments on each call for the same key", () => {
    incrementSessionCount("test-key");
    incrementSessionCount("test-key");
    expect(incrementSessionCount("test-key")).toBe(3);
  });

  it("tracks separate counts per key", () => {
    incrementSessionCount("a");
    incrementSessionCount("a");
    incrementSessionCount("b");
    expect(incrementSessionCount("a")).toBe(3);
    expect(incrementSessionCount("b")).toBe(2);
  });

  it("persists the count in sessionStorage", () => {
    incrementSessionCount("test-key");
    expect(sessionStorage.getItem("test-key")).toBe("1");
  });
});

describe("pickMessage", () => {
  const messages = ["a", "b", "c"];

  it("returns the message for each visit in turn", () => {
    expect(pickMessage(1, messages)).toBe("a");
    expect(pickMessage(2, messages)).toBe("b");
    expect(pickMessage(3, messages)).toBe("c");
  });

  it("keeps returning the last message past the end", () => {
    expect(pickMessage(9, messages)).toBe("c");
  });

  it("treats a visit below 1 as the first", () => {
    expect(pickMessage(0, messages)).toBe("a");
  });
});

describe("advanceSequence", () => {
  const target = ["s", "u", "s"];

  it("advances on the next expected key, ignoring case", () => {
    expect(advanceSequence(0, "S", target)).toBe(1);
    expect(advanceSequence(1, "u", target)).toBe(2);
    expect(advanceSequence(2, "s", target)).toBe(3);
  });

  it("restarts at 1 when a wrong key is the first of the target", () => {
    expect(advanceSequence(1, "s", target)).toBe(1);
  });

  it("drops to 0 on any other key", () => {
    expect(advanceSequence(2, "x", target)).toBe(0);
  });

  it("leaves progress alone for a bare Shift", () => {
    expect(advanceSequence(2, "Shift", target)).toBe(2);
  });

  it("keeps the part of a broken run that can still start the target", () => {
    const repeat = ["a", "a", "b"];
    expect(advanceSequence(2, "a", repeat)).toBe(2);
    expect(advanceSequence(2, "b", repeat)).toBe(3);
  });

  it("finishes the Konami code after an extra press of up", () => {
    let progress = 0;
    for (const key of ["ArrowUp", ...KONAMI]) {
      progress = advanceSequence(progress, key, KONAMI);
    }
    expect(progress).toBe(KONAMI.length);
  });

  it("matches the arrow keys of the Konami code whatever their case", () => {
    let progress = 0;
    for (const key of ["ArrowUp", "arrowup", "ARROWDOWN", "ArrowDown"]) {
      progress = advanceSequence(progress, key, KONAMI);
    }
    expect(progress).toBe(4);
  });
});

describe("rareMissingLine", () => {
  it("turns up for about one missing page in twenty", () => {
    expect(rareMissingLine(() => 0)).toBe(BELLA_LINE);
    expect(rareMissingLine(() => 0.049)).toBe(BELLA_LINE);
    expect(rareMissingLine(() => 0.05)).toBeUndefined();
    expect(rareMissingLine(() => 0.99)).toBeUndefined();
  });

  it("is the Bella Goth line", () => {
    expect(BELLA_LINE).toBe("Bella Goth isn't here either.");
  });
});

describe("isTypingTarget", () => {
  it("is true for form fields and editable content", () => {
    expect(isTypingTarget({ tagName: "INPUT" })).toBe(true);
    expect(isTypingTarget({ tagName: "TEXTAREA" })).toBe(true);
    expect(isTypingTarget({ tagName: "SELECT" })).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true })).toBe(
      true
    );
  });

  it("is false for other elements and for no target", () => {
    expect(isTypingTarget({ tagName: "BODY" })).toBe(false);
    expect(isTypingTarget({})).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("isJacarandaSeason", () => {
  it("is true in October and November", () => {
    expect(isJacarandaSeason(new Date(2026, 9, 1))).toBe(true);
    expect(isJacarandaSeason(new Date(2026, 10, 30))).toBe(true);
  });

  it("is false in the other months", () => {
    expect(isJacarandaSeason(new Date(2026, 8, 30))).toBe(false);
    expect(isJacarandaSeason(new Date(2026, 11, 1))).toBe(false);
  });
});

describe("petal", () => {
  it("spreads petals evenly across the width", () => {
    expect(petal(0, 4).left).toBe(12.5);
    expect(petal(3, 4).left).toBe(87.5);
  });

  it("keeps drift and size in range", () => {
    for (let i = 0; i < 40; i++) {
      const p = petal(i, 40);
      expect(Math.abs(p.drift)).toBeLessThanOrEqual(5);
      expect(p.size).toBeGreaterThanOrEqual(9);
      expect(p.size).toBeLessThanOrEqual(14);
    }
  });

  it("lands every petal within one short pass (WCAG 2.2.2)", () => {
    expect(PETAL_PASS_SECONDS).toBeLessThanOrEqual(5);
    for (let i = 0; i < 40; i++) {
      const p = petal(i, 40);
      expect(p.delay).toBeGreaterThanOrEqual(0);
      expect(p.duration).toBeGreaterThan(2);
      expect(p.delay + p.duration).toBeLessThanOrEqual(PETAL_PASS_SECONDS);
    }
  });

  it("gives the same layout every time", () => {
    expect(petal(5, 14)).toEqual(petal(5, 14));
  });
});

describe("hkLine", () => {
  it("starts with the greeting and rotates through every line", () => {
    expect(hkLine(1)).toBe(HK_LINES[0]);
    expect(hkLine(HK_LINES.length + 1)).toBe(HK_LINES[0]);
    expect(new Set(HK_LINES.map((_, i) => hkLine(i + 1))).size).toBe(
      HK_LINES.length
    );
  });

  it("treats a count below 1 as the first summons", () => {
    expect(hkLine(0)).toBe(HK_LINES[0]);
  });

  it("calls the visitor meatbag at least once", () => {
    expect(HK_LINES.some((line) => line.includes("meatbag"))).toBe(true);
  });
});

describe("formatSimoleons", () => {
  it("writes the § sign and thousands commas", () => {
    expect(formatSimoleons(0)).toBe("§0");
    expect(formatSimoleons(1000)).toBe("§1,000");
    expect(formatSimoleons(1051000)).toBe("§1,051,000");
  });

  it("rounds to whole Simoleons", () => {
    expect(formatSimoleons(999.6)).toBe("§1,000");
  });

  it("has an amount for each cheat", () => {
    expect(CHEATS.rosebud).toBe(1000);
    expect(CHEATS.motherlode).toBe(50000);
  });
});

describe("countUp", () => {
  it("runs from the start to the end", () => {
    expect(countUp(0, 1000, 0)).toBe(0);
    expect(countUp(0, 1000, 1)).toBe(1000);
  });

  it("eases out, so it is past halfway at the midpoint", () => {
    expect(countUp(0, 1000, 0.5)).toBeGreaterThan(500);
  });

  it("clamps times outside 0 to 1", () => {
    expect(countUp(0, 1000, -1)).toBe(0);
    expect(countUp(0, 1000, 2)).toBe(1000);
  });
});

describe("grumpyLine", () => {
  it("says nothing until a landmark has been poked five times", () => {
    expect(POKES_TO_GRUMBLE).toBe(5);
    for (let pokes = 0; pokes < POKES_TO_GRUMBLE; pokes++) {
      expect(grumpyLine("The keep", pokes)).toBeUndefined();
    }
  });

  it("gets testier, then settles on the last line", () => {
    const lines = [5, 6, 7, 8].map((n) => grumpyLine("The keep", n));
    expect(new Set(lines).size).toBe(4);
    expect(grumpyLine("The keep", 20)).toBe(lines[3]);
    for (const line of lines) expect(line).toMatch(/^The keep /);
  });
});

describe("recordPoke", () => {
  it("adds this poke to the ones still inside the window", () => {
    expect(recordPoke([], 1000)).toEqual([1000]);
    expect(recordPoke([1000, 2000], 3000)).toEqual([1000, 2000, 3000]);
  });

  it("forgets pokes older than the window, so slow clicking never counts", () => {
    const start = 10_000;
    expect(recordPoke([start], start + POKE_WINDOW_MS + 1)).toEqual([
      start + POKE_WINDOW_MS + 1,
    ]);
    let pokes: number[] = [];
    for (let i = 0; i < 10; i++) pokes = recordPoke(pokes, i * POKE_WINDOW_MS);
    expect(pokes).toHaveLength(1);
  });

  it("reaches five when someone clicks fast", () => {
    let pokes: number[] = [];
    for (let i = 0; i < 5; i++) pokes = recordPoke(pokes, i * 300);
    expect(pokes).toHaveLength(POKES_TO_GRUMBLE);
  });
});

describe("chickenWalks", () => {
  it("walks about one time in three", () => {
    expect(chickenWalks(() => 0)).toBe(true);
    expect(chickenWalks(() => 0.34)).toBe(true);
    expect(chickenWalks(() => 0.35)).toBe(false);
  });
});
