import { describe, expect, it } from "vitest";
import {
  contourPaths,
  DEPTHS,
  exploredLabel,
  heightAt,
  ISLAND_DEPTH,
  LANDMARKS,
  LEVELS,
  landmarkForPath,
  MAP_HEIGHT,
  MAP_WIDTH,
  MINOR_LEVELS,
  parseVisited,
  recordVisit,
  ringPath,
  saddlePairs,
  terraceAt,
  toMap,
  traceContours,
  valueNoise,
} from "./island";

describe("height field", () => {
  it("gives the same noise every time, between 0 and 1", () => {
    const samples = [
      [0.3, 0.7],
      [12.5, -4.25],
      [-3, 9.99],
    ];
    for (const [x, y] of samples) {
      const n = valueNoise(x, y);
      expect(n).toBe(valueNoise(x, y));
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(1);
    }
  });

  it("is sea at every edge and land in the middle", () => {
    expect(heightAt(-1, 0)).toBeLessThan(0);
    expect(heightAt(1, 0)).toBeLessThan(0);
    expect(heightAt(0, -ISLAND_DEPTH)).toBeLessThan(0);
    expect(heightAt(0, ISLAND_DEPTH)).toBeLessThan(0);
    expect(heightAt(0.05, -0.06)).toBeGreaterThan(LEVELS.at(-1) as number);
  });

  it("puts every landmark on dry land", () => {
    for (const { id, x, y } of LANDMARKS) {
      expect(heightAt(x, y), id).toBeGreaterThan(0.02);
    }
  });
});

describe("contours", () => {
  it("traces closed rings at the coast", () => {
    const rings = traceContours(0, 40);
    expect(rings.length).toBeGreaterThan(0);
    for (const ring of rings) {
      expect(ring.length).toBeGreaterThan(2);
      for (const [x, y] of ring) {
        expect(Math.abs(heightAt(x, y))).toBeLessThan(0.08);
      }
    }
  });

  it("keeps the minor contours between the bands and the depths offshore", () => {
    expect(MINOR_LEVELS).toHaveLength(LEVELS.length - 1);
    MINOR_LEVELS.forEach((level, index) => {
      expect(level).toBeGreaterThan(LEVELS[index]);
      expect(level).toBeLessThan(LEVELS[index + 1]);
    });
    for (const depth of DEPTHS) {
      expect(traceContours(depth, 40).length).toBeGreaterThan(0);
    }
  });

  it("counts the terraces under a height", () => {
    expect(terraceAt(-0.2)).toBe(0);
    expect(terraceAt(0)).toBe(1);
    expect(terraceAt(0.3)).toBe(3);
    expect(terraceAt(2)).toBe(LEVELS.length);
  });

  it("finds nothing above the summit", () => {
    expect(traceContours(5, 20)).toEqual([]);
  });

  it("resolves both saddle cases without dropping a ring", () => {
    for (const level of [0.2, 0.3, 0.4, 0.5]) {
      for (const columns of [24, 31, 47]) {
        expect(traceContours(level, columns).length).toBeGreaterThan(0);
      }
    }
  });

  it("joins a saddle through the middle by the corners' average", () => {
    expect(saddlePairs([1, -1, 1, -1])).toEqual([
      [0, 1],
      [2, 3],
    ]);
    expect(saddlePairs([1, -3, 1, -3])).toEqual([
      [3, 0],
      [1, 2],
    ]);
  });

  it("draws one closed path per level", () => {
    const paths = contourPaths(LEVELS, 30);
    expect(paths.map(({ level }) => level)).toEqual([...LEVELS]);
    for (const { d } of paths) expect(d).toMatch(/^M.*Z$/);
  });

  it("writes a ring as map pixels to one decimal place", () => {
    expect(
      ringPath([
        [-1, -ISLAND_DEPTH],
        [0, 0],
        [1, ISLAND_DEPTH],
      ])
    ).toBe(
      `M200 140Q400 280 600 420Q${MAP_WIDTH} ${MAP_HEIGHT} 400 280Q0 0 200 140Z`
    );
    expect(toMap([0.5, 0])).toEqual([600, 280]);
  });
});

describe("landmarks", () => {
  it("have unique ids and addresses on this site", () => {
    const ids = LANDMARKS.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { href } of LANDMARKS) expect(href).toMatch(/^\//);
  });

  it("match the page a visitor is on", () => {
    expect(landmarkForPath("/work")).toBe("harbour");
    expect(landmarkForPath("/blog/turning-28")).toBe("library");
    expect(landmarkForPath("/shelf", "#old-republic")).toBe("ruins");
    expect(landmarkForPath("/shelf")).toBeUndefined();
    expect(landmarkForPath("/")).toBeUndefined();
    expect(landmarkForPath("/workshop")).toBeUndefined();
  });
});

describe("fog of war", () => {
  it("reads only known landmarks from storage", () => {
    expect(parseVisited(null).size).toBe(0);
    expect(parseVisited("")).toEqual(new Set());
    expect(parseVisited("library,nowhere,camp")).toEqual(
      new Set(["library", "camp"])
    );
  });

  it("records each visit once, in a stable order", () => {
    const once = recordVisit(null, "camp");
    expect(once).toBe("camp");
    expect(recordVisit(once, "library")).toBe("camp,library");
    expect(recordVisit("camp,library", "camp")).toBe("camp,library");
    expect(recordVisit("camp", "nowhere")).toBe("camp");
  });

  it("counts what has been explored", () => {
    expect(exploredLabel(new Set(["camp"]))).toBe(
      `Explored 1 of ${LANDMARKS.length}`
    );
  });
});
