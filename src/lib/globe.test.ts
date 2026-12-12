import { describe, expect, it } from "vitest";
import {
  AFRICA,
  EUROPE,
  GLOBE_RADIUS,
  globeView,
  graticulePaths,
  OLD_NAMES,
  outlinePath,
  placeNames,
  project,
} from "./globe";

const view = { lon: 15, lat: 28, radius: 100 };

describe("project", () => {
  it("puts the centre of the view in the middle", () => {
    const point = project(15, 28, view);
    expect(point.x).toBeCloseTo(0, 10);
    expect(point.y).toBeCloseTo(0, 10);
    expect(point.visible).toBe(true);
  });

  it("draws north up and east to the right", () => {
    expect(project(15, 50, view).y).toBeLessThan(0);
    expect(project(40, 28, view).x).toBeGreaterThan(0);
  });

  it("puts the edge of the disc a quarter turn from the centre", () => {
    const edge = project(105, 0, { lon: 15, lat: 0, radius: 100 });
    expect(Math.hypot(edge.x, edge.y)).toBeCloseTo(100, 6);
  });

  it("hides the far side of the globe", () => {
    expect(project(-165, -28, view).visible).toBe(false);
  });
});

describe("graticulePaths", () => {
  it("draws meridians and parallels every 30 degrees", () => {
    const paths = graticulePaths(view);
    expect(paths.length).toBeGreaterThan(10);
    for (const d of paths) expect(d).toMatch(/^M/);
  });

  it("stays inside the disc", () => {
    for (const d of graticulePaths(view)) {
      const numbers = [...d.matchAll(/-?\d+(\.\d+)?/g)].map((m) =>
        Number(m[0])
      );
      for (let i = 0; i < numbers.length; i += 2) {
        const x = numbers[i] as number;
        const y = numbers[i + 1] as number;
        expect(Math.hypot(x, y)).toBeLessThanOrEqual(100.1);
      }
    }
  });
});

describe("outlinePath", () => {
  it("closes a ring that is all on the near side", () => {
    expect(outlinePath(AFRICA, view)).toMatch(/^M.*Z$/);
    expect(outlinePath(EUROPE, view)).toMatch(/^M.*Z$/);
  });

  it("breaks a ring where it goes round the back", () => {
    const d = outlinePath(
      [
        [0, 0],
        [5, 5],
        [180, 0],
        [10, 10],
        [20, 0],
      ],
      { lon: 10, lat: 0, radius: 100 }
    );
    expect(d.match(/M/g)).toHaveLength(2);
    expect(d).not.toContain("Z");
  });

  it("draws nothing for a ring that is all out of sight", () => {
    expect(
      outlinePath(
        [
          [-170, 0],
          [-160, 10],
          [-150, 0],
        ],
        view
      )
    ).toBe("");
  });
});

describe("globeView", () => {
  it("turns the globe a little from west to east", () => {
    expect(globeView(0).lon).toBeLessThan(globeView(1).lon);
    expect(globeView(-1)).toEqual(globeView(0));
    expect(globeView(2)).toEqual(globeView(1));
    expect(globeView(0.5).radius).toBe(GLOBE_RADIUS);
  });
});

describe("placeNames", () => {
  /** A rough box around a label: 11px mono letters are about 6.6px wide. */
  function box(label: ReturnType<typeof placeNames>[number]) {
    const longest = Math.max(...label.lines.map((line) => line.length));
    const width = longest * 6.6;
    const left =
      label.anchor === "end"
        ? label.text[0] - width
        : label.anchor === "middle"
          ? label.text[0] - width / 2
          : label.text[0];
    const top = label.text[1] - 10;
    return {
      left,
      right: left + width,
      top,
      bottom: top + 13 * label.lines.length,
    };
  }

  it("names every old country", () => {
    const names = OLD_NAMES.map((n) => n.lines[0]);
    for (const name of [
      "USSR",
      "Yugoslavia",
      "East Germany",
      "West Germany",
      "Czechoslovakia",
      "South West Africa",
    ]) {
      expect(names).toContain(name);
    }
  });

  it.each([0, 0.5, 1])(
    "keeps every name on the plate and clear of the others at %s of the turn",
    (t) => {
      const labels = placeNames(globeView(t));
      expect(labels).toHaveLength(OLD_NAMES.length);
      const boxes = labels.map(box);
      for (const b of boxes) {
        expect(b.left).toBeGreaterThanOrEqual(-170);
        expect(b.right).toBeLessThanOrEqual(170);
        expect(b.top).toBeGreaterThanOrEqual(-170);
        expect(b.bottom).toBeLessThanOrEqual(170);
      }
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i] as (typeof boxes)[number];
          const b = boxes[j] as (typeof boxes)[number];
          const apart =
            a.right <= b.left ||
            b.right <= a.left ||
            a.bottom <= b.top ||
            b.bottom <= a.top;
          expect(apart, `${labels[i]?.lines[0]} / ${labels[j]?.lines[0]}`).toBe(
            true
          );
        }
      }
    }
  );

  it("leaves out a name on the far side", () => {
    expect(placeNames({ lon: -160, lat: -20, radius: 100 })).toHaveLength(0);
  });
});
