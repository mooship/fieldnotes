import { describe, expect, it } from "vitest";
import { heightAt, LANDMARKS, LEVELS, type Point } from "./island";
import {
  glintPoint,
  PALM_HEIGHTS,
  palmSpots,
  seaDepth,
  sunFor,
  TROPIC_LAYERS,
} from "./tropic";

describe("TROPIC_LAYERS", () => {
  it("names one colour for each contour layer, from the beach up", () => {
    expect(TROPIC_LAYERS).toHaveLength(LEVELS.length);
    expect(TROPIC_LAYERS[0]).toBe("--tropic-sand");
    expect(TROPIC_LAYERS.at(-1)).toBe("--tropic-peak");
  });
});

describe("seaDepth", () => {
  it("is 0 at the shore and on land, and 1 in open water", () => {
    expect(seaDepth(0)).toBe(0);
    expect(seaDepth(0.3)).toBe(0);
    expect(seaDepth(-1)).toBe(1);
  });

  it("deepens steadily from the shore outwards", () => {
    const depths = [-0.02, -0.05, -0.09, -0.13].map(seaDepth);
    for (let i = 1; i < depths.length; i++) {
      expect(depths[i]).toBeGreaterThan(depths[i - 1] as number);
    }
  });
});

describe("glintPoint", () => {
  it("puts an overhead sun straight under an eye above it", () => {
    expect(glintPoint([0.3, 2, -0.4], [0, 1, 0])).toEqual([0.3, -0.4]);
  });

  it("puts a sun behind the scene between it and the eye", () => {
    const [x, z] = glintPoint([0, 1, 1], [0, 1, -1]) as Point;
    expect(x).toBeCloseTo(0, 10);
    expect(z).toBeCloseTo(0, 10);
  });

  it("has no glint with the eye under water or the sun below the horizon", () => {
    expect(glintPoint([0, -1, 0], [0, 1, 0])).toBeNull();
    expect(glintPoint([0, 1, 0], [0, -1, 0])).toBeNull();
  });
});

describe("sunFor", () => {
  it("points the sun so its glint lands where asked", () => {
    const eye = [0.2, 1.55, 2.05] as const;
    const [x, z] = glintPoint(eye, sunFor(eye, [0.7, -0.5])) as Point;
    expect(x).toBeCloseTo(0.7, 10);
    expect(z).toBeCloseTo(-0.5, 10);
  });

  it("returns a unit vector", () => {
    const [x, y, z] = sunFor([0, 1, 1], [0.5, 0]);
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 10);
  });
});

describe("palmSpots", () => {
  const harbour = LANDMARKS.find((l) => l.id === "harbour");
  if (!harbour) throw new Error("The map has no harbour");
  const near: Point[] = [[harbour.x, harbour.y]];
  const spots = palmSpots(near, 5);

  it("finds the number of palms asked for, and the same ones every time", () => {
    expect(spots).toHaveLength(5);
    expect(palmSpots(near, 5)).toEqual(spots);
  });

  it("plants them on low land near the places asked for", () => {
    for (const [x, y] of spots) {
      const height = heightAt(x, y);
      expect(height).toBeGreaterThanOrEqual(PALM_HEIGHTS[0]);
      expect(height).toBeLessThanOrEqual(PALM_HEIGHTS[1]);
      expect(Math.hypot(x - harbour.x, y - harbour.y)).toBeLessThan(0.25);
    }
  });

  it("keeps them apart and off every landmark", () => {
    spots.forEach(([x, y], i) => {
      for (const landmark of LANDMARKS) {
        expect(Math.hypot(x - landmark.x, y - landmark.y)).toBeGreaterThan(
          0.08
        );
      }
      for (const [ox, oy] of spots.slice(i + 1)) {
        expect(Math.hypot(x - ox, y - oy)).toBeGreaterThan(0.05);
      }
    });
  });

  it("finds none in open water", () => {
    expect(palmSpots([[0.95, 0.65]], 3)).toEqual([]);
  });
});
