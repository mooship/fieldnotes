/**
The island on the home page. One height field drives both drawings: the
contour map in `Island.astro` is traced from it with marching squares, and the
3D model in `src/scripts/island-3d.ts` is built from the same heights, so the
two cannot drift apart.

Coordinates are in island units: x runs from -1 (west) to 1 (east) and y from
-ISLAND_DEPTH (north) to ISLAND_DEPTH (south). A height of 0 is the coastline.
*/

export const ISLAND_DEPTH = 0.7;

/** Pixels per island unit in the map's viewBox. */
export const MAP_SCALE = 400;
export const MAP_WIDTH = 2 * MAP_SCALE;
export const MAP_HEIGHT = 2 * ISLAND_DEPTH * MAP_SCALE;

/** Contour levels, from the coastline up. Each one is a filled band. */
export const LEVELS = [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72] as const;

/** Thin contours between the filled bands. */
export const MINOR_LEVELS = LEVELS.slice(1).map((level) => level - 0.06);

/** Depth lines offshore. */
export const DEPTHS = [-0.05, -0.12] as const;

interface Hill {
  x: number;
  y: number;
  radius: number;
  height: number;
}

const HILLS: readonly Hill[] = [
  { x: 0.04, y: -0.08, radius: 0.22, height: 0.92 },
  { x: -0.16, y: 0.02, radius: 0.2, height: 0.5 },
  { x: -0.45, y: 0.04, radius: 0.19, height: 0.52 },
  { x: 0.42, y: -0.18, radius: 0.17, height: 0.62 },
  { x: 0.64, y: 0.08, radius: 0.15, height: 0.46 },
  { x: 0.2, y: 0.12, radius: 0.18, height: 0.42 },
  { x: 0.12, y: 0.34, radius: 0.15, height: 0.36 },
  { x: -0.3, y: 0.3, radius: 0.15, height: 0.3 },
  { x: -0.62, y: 0.24, radius: 0.12, height: 0.28 },
  { x: -0.78, y: 0.32, radius: 0.09, height: 0.26 },
  { x: -0.18, y: -0.32, radius: 0.15, height: 0.34 },
  { x: 0.4, y: 0.4, radius: 0.13, height: -0.45 },
  { x: -0.5, y: -0.28, radius: 0.12, height: -0.3 },
  { x: 0.8, y: -0.36, radius: 0.06, height: 0.3 },
  { x: -0.86, y: -0.12, radius: 0.05, height: 0.26 },
];

const SEA_LEVEL_OFFSET = 0.12;
const ROUGHNESS = 0.07;

function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Smooth value noise in the range 0 to 1, the same on every run. */
export function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const tx = smooth(x - xi);
  const ty = smooth(y - yi);
  const top = hash(xi, yi) * (1 - tx) + hash(xi + 1, yi) * tx;
  const bottom = hash(xi, yi + 1) * (1 - tx) + hash(xi + 1, yi + 1) * tx;
  return top * (1 - ty) + bottom * ty;
}

/** Height of the island at a point. Negative is sea. */
export function heightAt(x: number, y: number): number {
  let h = -SEA_LEVEL_OFFSET;
  for (const hill of HILLS) {
    const d2 = (x - hill.x) ** 2 + (y - hill.y) ** 2;
    h += hill.height * Math.exp(-d2 / hill.radius ** 2);
  }
  h += (valueNoise(x * 5 + 10, y * 5 + 10) - 0.5) * 2 * ROUGHNESS;
  h += (valueNoise(x * 13 + 3, y * 13 + 7) - 0.5) * ROUGHNESS;
  const edge = Math.max(Math.abs(x), Math.abs(y) / ISLAND_DEPTH);
  if (edge > 0.9) h -= (edge - 0.9) * 4;
  return h;
}

/** How many contour levels lie at or below a height: 0 in the sea, 7 at the top. */
export function terraceAt(height: number): number {
  return LEVELS.filter((level) => height >= level).length;
}

export type Point = readonly [number, number];

/** Island units to map pixels. */
export function toMap([x, y]: Point): Point {
  return [(x + 1) * MAP_SCALE, (y + ISLAND_DEPTH) * MAP_SCALE];
}

/**
Which edges to join in a saddle cell, where all four edges cross the level.
Edges are numbered clockwise from the top. The average of the corners decides
whether the high corners connect through the middle.
*/
export function saddlePairs(
  corners: readonly number[]
): [[number, number], [number, number]] {
  const centre = corners.reduce((sum, value) => sum + value, 0) / 4;
  return centre >= 0 === corners[0] >= 0
    ? [
        [0, 1],
        [2, 3],
      ]
    : [
        [3, 0],
        [1, 2],
      ];
}

/**
Traces the closed rings where the height crosses `level`, with marching
squares on a grid of `columns` cells across. Every ring is closed because the
height field drops below sea level at the edges.
*/
export function traceContours(level: number, columns = 80): Point[][] {
  const rows = Math.round(columns * ISLAND_DEPTH);
  const step = 2 / columns;
  const x = (i: number) => -1 + i * step;
  const y = (j: number) => -ISLAND_DEPTH + j * step;
  const values: number[][] = [];
  for (let j = 0; j <= rows; j++) {
    const row: number[] = [];
    for (let i = 0; i <= columns; i++) row.push(heightAt(x(i), y(j)) - level);
    values.push(row);
  }

  const points = new Map<string, Point>();
  const links = new Map<string, string[]>();
  const edgePoint = (
    key: string,
    a: Point,
    b: Point,
    va: number,
    vb: number
  ) => {
    if (!points.has(key)) {
      const t = va / (va - vb);
      points.set(key, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return key;
  };
  const link = (p: string, q: string) => {
    links.set(p, [...(links.get(p) ?? []), q]);
    links.set(q, [...(links.get(q) ?? []), p]);
  };

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const v = [
        values[j][i],
        values[j][i + 1],
        values[j + 1][i + 1],
        values[j + 1][i],
      ];
      const corners: Point[] = [
        [x(i), y(j)],
        [x(i + 1), y(j)],
        [x(i + 1), y(j + 1)],
        [x(i), y(j + 1)],
      ];
      const keys = [
        `h${i},${j}`,
        `v${i + 1},${j}`,
        `h${i},${j + 1}`,
        `v${i},${j}`,
      ];
      const crossings: number[] = [];
      for (let e = 0; e < 4; e++) {
        const a = e;
        const b = (e + 1) % 4;
        if (v[a] >= 0 !== v[b] >= 0) crossings.push(e);
      }
      const pointOn = (e: number) =>
        edgePoint(
          keys[e],
          corners[e],
          corners[(e + 1) % 4],
          v[e],
          v[(e + 1) % 4]
        );
      if (crossings.length === 2) {
        link(pointOn(crossings[0]), pointOn(crossings[1]));
      } else if (crossings.length === 4) {
        for (const [a, b] of saddlePairs(v)) link(pointOn(a), pointOn(b));
      }
    }
  }

  const rings: Point[][] = [];
  const seen = new Set<string>();
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const ring: Point[] = [];
    let current: string | undefined = start;
    while (current !== undefined) {
      seen.add(current);
      ring.push(points.get(current) as Point);
      current = (links.get(current) as string[]).find((key) => !seen.has(key));
    }
    rings.push(ring);
  }
  return rings;
}

/**
A smooth closed SVG path through the ring, in whole map pixels: the map is
never drawn much wider than its 800 pixels, so finer coordinates only make the
page heavier. Each point becomes the control of a quadratic curve between the
midpoints on either side of it, which rounds off the grid's corners the way a
hand would.
*/
export function ringPath(ring: readonly Point[]): string {
  const { round } = Math;
  const pixels = ring.map(toMap);
  const mid = (a: Point, b: Point) =>
    `${round((a[0] + b[0]) / 2)} ${round((a[1] + b[1]) / 2)}`;
  const at = (i: number) => pixels[i % pixels.length];
  let d = `M${mid(at(0), at(1))}`;
  for (let i = 1; i <= pixels.length; i++) {
    const [px, py] = at(i);
    d += `Q${round(px)} ${round(py)} ${mid(at(i), at(i + 1))}`;
  }
  return `${d}Z`;
}

/** One path per level, every ring of that level in it. */
export function contourPaths(
  levels: readonly number[] = LEVELS,
  columns = 80
): { level: number; d: string }[] {
  return levels.map((level) => ({
    level,
    d: traceContours(level, columns).map(ringPath).join(""),
  }));
}

export type LandmarkIcon =
  | "lighthouse"
  | "library"
  | "workshop"
  | "observatory"
  | "camp"
  | "ruins"
  | "house"
  | "keep"
  | "greenhouse";

export interface Landmark {
  id: string;
  name: string;
  /** What lives there, in a few words. */
  label: string;
  /** One line for the list under the map. */
  blurb: string;
  /** One or two words for the plate on a phone, where the full plate won't fit. */
  short: string;
  href: string;
  icon: LandmarkIcon;
  x: number;
  y: number;
  /** Which side of the pictogram the name plate sits on. */
  side: LabelSide;
}

/** Each landmark's pictogram on a 24-unit grid centred on 0, drawn as strokes. */
export const LANDMARK_ICONS: Readonly<Record<LandmarkIcon, readonly string[]>> =
  {
    lighthouse: [
      "M-5 9L-3-7H3L5 9Z",
      "M-4-12H4V-7H-4Z",
      "M-5-12L0-17L5-12Z",
      "M-4.2 1H4.2",
    ],
    library: [
      "M-10 9H10V6H-10Z",
      "M-10-3L0-10L10-3Z",
      "M-6-3V6M-2-3V6M2-3V6M6-3V6",
    ],
    workshop: ["M-10 9V-2L-4-8V-2L2-8V-2L8-8V9Z", "M-2 9V3H3V9"],
    observatory: ["M-9 9V1H9V9Z", "M-8 1A8 8 0 0 1 8 1", "M1-5L7-11"],
    camp: ["M-10 9L0-7L10 9Z", "M-3 9L0 2L3 9", "M0-7V-14L5-12L0-10"],
    ruins: [
      "M-9 9V-6H-5V9Z",
      "M-2 9V0L0 2L2-1V9Z",
      "M5 9V-9H9V9Z",
      "M-11-6H-3",
    ],
    house: ["M-9 9V-1H9V9Z", "M-11-1L0-9L11-1", "M-2 9V3H2V9"],
    keep: ["M-7 9V-8H-4V-5H-1V-8H2V-5H5V-8H7V9Z", "M-2 9V3A2 2 0 0 1 2 3V9"],
    greenhouse: ["M-10 9V0A10 8 0 0 1 10 0V9Z", "M-4-6V9M4-6V9M-10 3H10"],
  };

export type LabelSide = "below" | "above" | "right" | "left";

export const LANDMARKS: readonly Landmark[] = [
  {
    id: "harbour",
    name: "The harbour",
    label: "Work",
    blurb: "Where I've worked, what I can do and how to reach me.",
    short: "Work",
    href: "/work",
    icon: "lighthouse",
    x: -0.7,
    y: 0.26,
    side: "right",
  },
  {
    id: "library",
    name: "The library",
    label: "Writing",
    blurb: "The blog: maps, games, books and whatever else won't leave me be.",
    short: "Writing",
    href: "/blog",
    icon: "library",
    x: -0.32,
    y: -0.16,
    side: "below",
  },
  {
    id: "workshop",
    name: "The workshop",
    label: "Projects",
    blurb: "MapCairn and geolint, my open-source mapping tools.",
    short: "Projects",
    href: "/projects",
    icon: "workshop",
    x: -0.02,
    y: -0.025,
    side: "above",
  },
  {
    id: "observatory",
    name: "The observatory",
    label: "Sci-fi",
    blurb:
      "Three-Body, which I think about every day, plus The Expanse and Altered Carbon.",
    short: "Sci-fi",
    href: "/shelf#science-fiction",
    icon: "observatory",
    x: 0.1,
    y: -0.34,
    side: "left",
  },
  {
    id: "camp",
    name: "Base camp",
    label: "Now",
    blurb: "What I'm doing, reading and playing at the moment.",
    short: "Now",
    href: "/now",
    icon: "camp",
    x: 0.3,
    y: -0.185,
    side: "above",
  },
  {
    id: "ruins",
    name: "The ruins",
    label: "Star Wars",
    blurb:
      "Knights of the Old Republic, my favourite game and the Star Wars I grew up with.",
    short: "Star Wars",
    href: "/shelf#old-republic",
    icon: "ruins",
    x: 0.5,
    y: -0.18,
    side: "below",
  },
  {
    id: "house",
    name: "The house",
    label: "The Sims",
    blurb: "The Sims, from a Huisgenoot demo in 2006 to Oasis Springs today.",
    short: "The Sims",
    href: "/shelf#the-sims",
    icon: "house",
    x: 0.18,
    y: 0.34,
    side: "left",
  },
  {
    id: "keep",
    name: "The keep",
    label: "Strategy games",
    blurb:
      "Age of Empires II and Crusader Kings III, my two favourite strategy games.",
    short: "Strategy",
    href: "/shelf#strategy",
    icon: "keep",
    x: 0.74,
    y: 0.125,
    side: "left",
  },
  {
    id: "greenhouse",
    name: "The greenhouse",
    label: "Gardening",
    blurb: "Roses, wild iris, aloe, spekboom and a few other succulents.",
    short: "Garden",
    href: "/shelf#gardening",
    icon: "greenhouse",
    x: -0.24,
    y: 0.15,
    side: "right",
  },
];

/**
How a landmark's name plate is drawn: the full plate (name and what it opens)
once the map is at least FULL_PLATE_WIDTH pixels wide, the short one below that.
*/
export type PlateLayout = "compact" | "full";

export const FULL_PLATE_WIDTH = 720;
/**
The narrowest map each layout is drawn at, in CSS pixels. Below the compact
width, Island.astro hides the plates and the list under the map does the linking.
*/
const NARROWEST: Record<PlateLayout, number> = {
  compact: 310,
  full: FULL_PLATE_WIDTH,
};
/** Half a pictogram's width and height, in island units. */
export const MARK_RADIUS = 0.045;
/** Gap between a pictogram's edge and its plate, in CSS pixels. */
export const PLATE_GAP = 4;

/** The shortest a plate may be on a phone, so it is a big enough target (WCAG 2.5.8). */
export const MIN_PLATE_HEIGHT = 24;

/**
What a plate's link is called on a wide map: the place and what it opens, such
as "The harbour, Work". On a phone the plate shows only its short word, and
that word is its name, so speech input matches what is on screen (WCAG 2.5.3).
*/
export function plateName({
  name,
  label,
}: Pick<Landmark, "name" | "label">): string {
  return `${name}, ${label}`;
}

/** A rough size for a name plate in CSS pixels, from its text. */
export function plateSize(
  { name, label, short }: Pick<Landmark, "name" | "label" | "short">,
  layout: PlateLayout
): { width: number; height: number } {
  return layout === "full"
    ? {
        width: Math.max(name.length * 7.6, label.length * 7.4) + 20,
        height: 38,
      }
    : { width: short.length * 7.4 + 12, height: MIN_PLATE_HEIGHT };
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
The box a landmark's plate covers, in island units, at the narrowest map that
layout is drawn at. The plate keeps its pixel size as the map grows, so a plate
that fits there fits at every wider size.
*/
export function plateBox(landmark: Landmark, layout: PlateLayout): Box {
  const units = 2 / NARROWEST[layout];
  const size = plateSize(landmark, layout);
  const width = size.width * units;
  const height = size.height * units;
  const gap = PLATE_GAP * units + MARK_RADIUS;
  const { x, y } = landmark;
  switch (landmark.side) {
    case "below":
      return {
        left: x - width / 2,
        right: x + width / 2,
        top: y + gap,
        bottom: y + gap + height,
      };
    case "above":
      return {
        left: x - width / 2,
        right: x + width / 2,
        top: y - gap - height,
        bottom: y - gap,
      };
    case "right":
      return {
        left: x + gap,
        right: x + gap + width,
        top: y - height / 2,
        bottom: y + height / 2,
      };
    case "left":
      return {
        left: x - gap - width,
        right: x - gap,
        top: y - height / 2,
        bottom: y + height / 2,
      };
  }
}

/** The square a landmark's pictogram covers, in island units. */
export function markBox({ x, y }: Pick<Landmark, "x" | "y">): Box {
  return {
    left: x - MARK_RADIUS,
    right: x + MARK_RADIUS,
    top: y - MARK_RADIUS,
    bottom: y + MARK_RADIUS,
  };
}

/** The share of a box, sampled on a grid, that is above sea level: 0 to 1. */
export function landShare(box: Box, steps = 8): number {
  let land = 0;
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= steps; j++) {
      const x = box.left + ((box.right - box.left) * i) / steps;
      const y = box.top + ((box.bottom - box.top) * j) / steps;
      if (heightAt(x, y) > 0) land++;
    }
  }
  return land / (steps + 1) ** 2;
}

export function boxesOverlap(a: Box, b: Box): boolean {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  );
}

/**
The landmark a page belongs to, for the explored count: a visit to any page
under a landmark's address marks it visited. `/shelf` pages match on the hash, which
the server never sees, so the caller passes `location.hash` too.
*/
export function landmarkForPath(
  pathname: string,
  hash = ""
): string | undefined {
  const here = `${pathname}${hash}`;
  const match = LANDMARKS.find(({ href }) => {
    if (href.includes("#")) return here === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  });
  return match?.id;
}

/** Where visited landmarks are kept, in this browser only. */
export const VISITS_KEY = "island-visits";

/** The stored list of visited landmarks, ignoring anything unrecognised. */
export function parseVisited(raw: string | null): Set<string> {
  const ids = new Set(LANDMARKS.map(({ id }) => id));
  if (!raw) return new Set();
  return new Set(raw.split(",").filter((id) => ids.has(id)));
}

/** Adds a visit and returns the value to store. */
export function recordVisit(raw: string | null, id: string): string {
  const visited = parseVisited(raw);
  visited.add(id);
  return [...parseVisited([...visited].join(","))].sort().join(",");
}

/** "Explored 3 of 9", for the sheet strip. */
export function exploredLabel(visited: ReadonlySet<string>): string {
  return `Explored ${visited.size} of ${LANDMARKS.length}`;
}

/** Every landmark that lives on a page, matching its address without the anchor. */
export function pageLandmarks(pathname: string): Landmark[] {
  const path = pathname.replace(/\/+$/, "") || "/";
  return LANDMARKS.filter(({ href }) => {
    const base = href.split("#")[0];
    return path === base || path.startsWith(`${base}/`);
  });
}
