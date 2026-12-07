import { describe, expect, it } from "vitest";
import {
  CONTOUR_VIEWBOX,
  COORDINATES,
  HILL,
  RINGS,
  ringTransform,
  SUMMIT,
} from "./contour";

describe("contour", () => {
  it("draws closed shapes", () => {
    expect(HILL).toMatch(/^M.*Z$/);
    expect(SUMMIT).toMatch(/^M/);
  });

  it("nests the rings from the outermost to the summit", () => {
    const scales = RINGS.map(([, , scale]) => scale);
    expect(scales).toEqual([...scales].sort((a, b) => b - a));
    expect(RINGS).toHaveLength(7);
  });

  it("places a ring with a translate and a scale", () => {
    expect(ringTransform([-10, -10, 1.45])).toBe(
      "translate(-10 -10) scale(1.45)"
    );
  });

  it("keeps the viewBox and coordinates the site shows", () => {
    expect(CONTOUR_VIEWBOX.split(" ")).toHaveLength(4);
    expect(COORDINATES).toBe("25.75° S · 28.23° E · Pretoria");
  });
});
