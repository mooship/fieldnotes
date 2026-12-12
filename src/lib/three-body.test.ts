import { describe, expect, it } from "vitest";
import {
  accelerations,
  advance,
  type Body,
  centreOfMass,
  DEFAULTS,
  energy,
  escaped,
  recentre,
  seededRandom,
  startingBodies,
  step,
  trace,
  type Vec3,
} from "./three-body";

/** Chenciner and Montgomery's figure eight: three equal masses chasing each other round one curve. */
const FIGURE_EIGHT: Body[] = [
  {
    mass: 1,
    position: [0.970_004_36, -0.243_087_53, 0],
    velocity: [0.466_203_685, 0.432_365_73, 0],
  },
  {
    mass: 1,
    position: [-0.970_004_36, 0.243_087_53, 0],
    velocity: [0.466_203_685, 0.432_365_73, 0],
  },
  {
    mass: 1,
    position: [0, 0, 0],
    velocity: [-0.932_407_37, -0.864_731_46, 0],
  },
];
const FIGURE_EIGHT_PERIOD = 6.326;

const distance = (a: Vec3, b: Vec3) =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const at = (bodies: readonly Body[], index: number) => bodies[index] as Body;

describe("accelerations", () => {
  it("pulls two bodies towards each other by the inverse square of their distance", () => {
    const [a, b] = accelerations(
      [
        { mass: 1, position: [-1, 0, 0], velocity: [0, 0, 0] },
        { mass: 1, position: [1, 0, 0], velocity: [0, 0, 0] },
      ],
      0
    );
    expect(a?.[0]).toBeCloseTo(0.25, 12);
    expect(b?.[0]).toBeCloseTo(-0.25, 12);
    expect(a?.[1]).toBe(0);
    expect(a?.[2]).toBe(0);
  });

  it("scales with the mass of the body doing the pulling", () => {
    const [light, heavy] = accelerations(
      [
        { mass: 1, position: [0, 0, 0], velocity: [0, 0, 0] },
        { mass: 3, position: [0, 2, 0], velocity: [0, 0, 0] },
      ],
      0
    );
    expect(light?.[1]).toBeCloseTo(0.75, 12);
    expect(heavy?.[1]).toBeCloseTo(-0.25, 12);
  });

  it("keeps the total force at zero, so momentum is conserved", () => {
    const bodies = startingBodies(seededRandom(7));
    const pulls = accelerations(bodies, DEFAULTS.softening);
    for (const axis of [0, 1, 2] as const) {
      const total = pulls.reduce(
        (sum, pull, index) => sum + at(bodies, index).mass * (pull[axis] ?? 0),
        0
      );
      expect(total).toBeCloseTo(0, 12);
    }
  });

  it("softens a close pass so two bodies on top of each other feel no pull", () => {
    const pulls = accelerations(
      [
        { mass: 1, position: [0, 0, 0], velocity: [0, 0, 0] },
        { mass: 1, position: [0, 0, 0], velocity: [0, 0, 0] },
      ],
      0.1
    );
    expect(pulls).toEqual([
      [0, 0, 0],
      [0, 0, 0],
    ]);
  });
});

describe("step", () => {
  it("moves a lone body in a straight line", () => {
    const [body] = step(
      [{ mass: 1, position: [1, 2, 3], velocity: [0.5, -1, 2] }],
      0.1,
      0
    );
    expect(body?.position[0]).toBeCloseTo(1.05, 12);
    expect(body?.position[1]).toBeCloseTo(1.9, 12);
    expect(body?.position[2]).toBeCloseTo(3.2, 12);
    expect(body?.velocity).toEqual([0.5, -1, 2]);
  });

  it("leaves the bodies it was given untouched", () => {
    const before = JSON.stringify(FIGURE_EIGHT);
    step(FIGURE_EIGHT, 0.01, 0);
    expect(JSON.stringify(FIGURE_EIGHT)).toBe(before);
  });

  it("brings the figure eight back to where it started after one period", () => {
    const dt = 0.001;
    let bodies: readonly Body[] = FIGURE_EIGHT;
    for (let i = 0; i < Math.round(FIGURE_EIGHT_PERIOD / dt); i++) {
      bodies = step(bodies, dt, 0);
    }
    bodies.forEach((body, index) => {
      expect(
        distance(body.position, at(FIGURE_EIGHT, index).position)
      ).toBeLessThan(0.01);
    });
  });

  it("holds the energy steady, as a symplectic integrator should", () => {
    const start = energy(FIGURE_EIGHT, DEFAULTS.softening);
    let bodies: readonly Body[] = FIGURE_EIGHT;
    for (let i = 0; i < 3000; i++) {
      bodies = step(bodies, DEFAULTS.dt, DEFAULTS.softening);
    }
    const drift = Math.abs(
      (energy(bodies, DEFAULTS.softening) - start) / start
    );
    expect(drift).toBeLessThan(1e-4);
  });
});

describe("energy", () => {
  it("is the negative pull of two bodies at rest", () => {
    expect(
      energy(
        [
          { mass: 2, position: [0, 0, 0], velocity: [0, 0, 0] },
          { mass: 3, position: [0, 0, 2], velocity: [0, 0, 0] },
        ],
        0
      )
    ).toBeCloseTo(-3, 12);
  });

  it("adds the motion of every body", () => {
    expect(
      energy([{ mass: 2, position: [0, 0, 0], velocity: [3, 0, 4] }], 0)
    ).toBeCloseTo(25, 12);
  });

  it("softens the pull of a close pair", () => {
    expect(
      energy(
        [
          { mass: 1, position: [0, 0, 0], velocity: [0, 0, 0] },
          { mass: 1, position: [0, 0, 0], velocity: [0, 0, 0] },
        ],
        0.5
      )
    ).toBeCloseTo(-2, 12);
  });
});

describe("centre of mass", () => {
  it("weights each body by its mass", () => {
    const centre = centreOfMass([
      { mass: 1, position: [0, 0, 0], velocity: [4, 0, 0] },
      { mass: 3, position: [4, 8, 0], velocity: [0, 0, 4] },
    ]);
    expect(centre.position).toEqual([3, 6, 0]);
    expect(centre.velocity).toEqual([1, 0, 3]);
  });

  it("moves the bodies into a frame where the centre sits still at the origin", () => {
    const moved = recentre([
      { mass: 1, position: [0, 0, 0], velocity: [4, 0, 0] },
      { mass: 3, position: [4, 8, 0], velocity: [0, 0, 4] },
    ]);
    const centre = centreOfMass(moved);
    expect(centre.position).toEqual([0, 0, 0]);
    expect(centre.velocity).toEqual([0, 0, 0]);
    expect(at(moved, 0).position).toEqual([-3, -6, 0]);
  });
});

describe("escaped", () => {
  it("is false while every body stays near the centre", () => {
    expect(escaped(FIGURE_EIGHT, DEFAULTS.limit)).toBe(false);
  });

  it("is true once a body is flung past the limit", () => {
    expect(
      escaped(
        [
          { mass: 1, position: [0, 0, 0], velocity: [0, 0, 0] },
          { mass: 1, position: [0, 0, 0], velocity: [0, 0, 0] },
          { mass: 1, position: [0, 30, 0], velocity: [0, 0, 0] },
        ],
        DEFAULTS.limit
      )
    ).toBe(true);
  });
});

describe("seededRandom", () => {
  it("gives the same numbers for the same seed, between 0 and 1", () => {
    const first = seededRandom(42);
    const second = seededRandom(42);
    for (let i = 0; i < 50; i++) {
      const value = first();
      expect(value).toBe(second());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("gives different numbers for a different seed", () => {
    expect(seededRandom(1)()).not.toBe(seededRandom(2)());
  });
});

describe("startingBodies", () => {
  it("makes three suns of equal mass around a centre at rest", () => {
    const bodies = startingBodies(seededRandom(3));
    expect(bodies).toHaveLength(3);
    for (const body of bodies) expect(body.mass).toBe(1);
    const centre = centreOfMass(bodies);
    for (const axis of [0, 1, 2] as const) {
      expect(centre.position[axis]).toBeCloseTo(0, 12);
      expect(centre.velocity[axis]).toBeCloseTo(0, 12);
    }
  });

  it("binds them together, so they start on orbits and not flying apart", () => {
    for (let seed = 1; seed <= 20; seed++) {
      expect(
        energy(startingBodies(seededRandom(seed)), DEFAULTS.softening)
      ).toBeLessThan(0);
    }
  });

  it("starts the same way for the same seed", () => {
    expect(startingBodies(seededRandom(9))).toEqual(
      startingBodies(seededRandom(9))
    );
  });
});

describe("advance", () => {
  it("takes the given number of steps", () => {
    const random = seededRandom(5);
    const result = advance(FIGURE_EIGHT, 4, DEFAULTS, random);
    let expected: readonly Body[] = FIGURE_EIGHT;
    for (let i = 0; i < 4; i++) {
      expected = step(expected, DEFAULTS.dt, DEFAULTS.softening);
    }
    expect(result.reset).toBe(false);
    expect(result.bodies).toEqual(expected);
  });

  it("starts again with new suns when one is flung too far to watch", () => {
    const flung: Body[] = [
      { mass: 1, position: [0, 0, 0], velocity: [0, 0, 0] },
      { mass: 1, position: [0.1, 0, 0], velocity: [0, 0, 0] },
      { mass: 1, position: [40, 0, 0], velocity: [5, 0, 0] },
    ];
    const result = advance(flung, 10, DEFAULTS, seededRandom(11));
    expect(result.reset).toBe(true);
    expect(result.bodies).toEqual(startingBodies(seededRandom(11)));
  });
});

describe("trace", () => {
  it("records every position of every body, from the start", () => {
    const paths = trace(FIGURE_EIGHT, 10, DEFAULTS);
    expect(paths).toHaveLength(3);
    for (const [index, path] of paths.entries()) {
      expect(path).toHaveLength(11);
      expect(path[0]).toEqual(at(FIGURE_EIGHT, index).position);
    }
  });

  it("stops where a body escapes", () => {
    const flung: Body[] = [
      { mass: 1, position: [0, 0, 0], velocity: [0, 0, 0] },
      { mass: 1, position: [0.1, 0, 0], velocity: [0, 0, 0] },
      { mass: 1, position: [3.99, 0, 0], velocity: [50, 0, 0] },
    ];
    const paths = trace(flung, 100, DEFAULTS);
    for (const path of paths) {
      expect(path.length).toBeGreaterThan(1);
      expect(path.length).toBeLessThan(101);
    }
  });
});
