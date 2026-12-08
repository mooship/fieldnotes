import { describe, expect, it } from "vitest";
import {
  stitchesPath,
  TATREEZ_ACCENT,
  TATREEZ_CELL,
  TATREEZ_INK,
  TATREEZ_STITCHES,
  TATREEZ_VIEWBOX,
} from "./tatreez";

const key = (x: number, y: number) => `${x},${y}`;

describe("tatreez", () => {
  it("has stitches in two tones and none twice", () => {
    expect(TATREEZ_STITCHES.length).toBeGreaterThan(40);
    expect(new Set(TATREEZ_STITCHES.map((s) => s.tone))).toEqual(
      new Set(["ink", "accent"])
    );
    const places = TATREEZ_STITCHES.map((s) => key(s.x, s.y));
    expect(new Set(places).size).toBe(places.length);
  });

  it("is the same when turned a quarter, and when flipped", () => {
    const tones = new Map(TATREEZ_STITCHES.map((s) => [key(s.x, s.y), s.tone]));
    for (const { x, y, tone } of TATREEZ_STITCHES) {
      expect(tones.get(key(-y, x))).toBe(tone);
      expect(tones.get(key(-x, y))).toBe(tone);
      expect(tones.get(key(y, x))).toBe(tone);
    }
  });

  it("keeps every stitch inside the view box, with a margin", () => {
    const [minX, minY, width, height] = TATREEZ_VIEWBOX.split(" ").map(Number);
    for (const { x, y } of TATREEZ_STITCHES) {
      const left = x * TATREEZ_CELL - TATREEZ_CELL / 2;
      const top = y * TATREEZ_CELL - TATREEZ_CELL / 2;
      expect(left).toBeGreaterThan(minX as number);
      expect(left + TATREEZ_CELL).toBeLessThan(
        (minX as number) + (width as number)
      );
      expect(top).toBeGreaterThan(minY as number);
      expect(top + TATREEZ_CELL).toBeLessThan(
        (minY as number) + (height as number)
      );
    }
  });

  it("draws each stitch as a cross of two strokes", () => {
    expect(stitchesPath([{ x: 0, y: 0, tone: "ink" }])).toBe(
      "M-4,-4L4,4M4,-4L-4,4"
    );
    expect(stitchesPath([])).toBe("");
  });

  it("splits the paths by tone and loses no stitch", () => {
    const strokes = (d: string) => d.split("M").length - 1;
    expect(strokes(TATREEZ_INK) + strokes(TATREEZ_ACCENT)).toBe(
      TATREEZ_STITCHES.length * 2
    );
    expect(TATREEZ_ACCENT).not.toBe("");
  });
});
