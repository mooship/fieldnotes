import { describe, expect, it } from "vitest";
import { LANDMARKS } from "./island";
import { planetAt, planetLayout, starField } from "./star-map";

describe("planetLayout", () => {
  const planets = planetLayout(LANDMARKS);

  it("makes one planet for each landmark, with its page and label", () => {
    expect(planets.map((p) => p.href)).toEqual(LANDMARKS.map((l) => l.href));
    expect(planets.map((p) => p.label)).toEqual(LANDMARKS.map((l) => l.label));
  });

  it("gives each planet its own orbit, further out in turn", () => {
    for (let i = 1; i < planets.length; i++) {
      const inner = planets[i - 1] as (typeof planets)[number];
      const outer = planets[i] as (typeof planets)[number];
      expect(outer.orbit - inner.orbit).toBeGreaterThan(
        inner.size + outer.size
      );
    }
  });

  it("moves outer planets more slowly", () => {
    for (let i = 1; i < planets.length; i++) {
      expect((planets[i] as (typeof planets)[number]).speed).toBeLessThan(
        (planets[i - 1] as (typeof planets)[number]).speed
      );
    }
  });

  it("is the same every time", () => {
    expect(planetLayout(LANDMARKS)).toEqual(planets);
  });
});

describe("planetAt", () => {
  const [planet] = planetLayout(LANDMARKS);

  it("keeps a planet on its orbit", () => {
    for (const seconds of [0, 3, 40]) {
      const [x, z] = planetAt(planet as NonNullable<typeof planet>, seconds);
      expect(Math.hypot(x, z)).toBeCloseTo(planet?.orbit ?? 0, 10);
    }
  });

  it("starts at the planet's own angle and moves on with time", () => {
    const p = planet as NonNullable<typeof planet>;
    expect(planetAt(p, 0)).toEqual([
      Math.cos(p.angle) * p.orbit,
      Math.sin(p.angle) * p.orbit,
    ]);
    expect(planetAt(p, 10)).not.toEqual(planetAt(p, 0));
  });
});

describe("starField", () => {
  it("scatters the requested number of stars on a far shell", () => {
    const stars = starField(200);
    expect(stars).toHaveLength(200);
    for (const [x, y, z] of stars) {
      const distance = Math.hypot(x, y, z);
      expect(distance).toBeGreaterThan(19.99);
      expect(distance).toBeLessThan(30.01);
    }
  });

  it("is the same every time", () => {
    expect(starField(20)).toEqual(starField(20));
  });
});
