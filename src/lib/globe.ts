/**
The globe that appears when someone types "1989", after the author's
grandfather's globe from that year or before. It is drawn here from first
principles: an orthographic projection, a graticule, two very rough
hand-drawn coastlines and the names of countries that have since changed.
Nothing is traced from a real map; the outlines are a few dozen points each.
*/

/** Longitude and latitude in degrees. */
export type LonLat = readonly [number, number];

/** Where the globe is turned to, and how big it is drawn, in SVG units. */
export interface GlobeView {
  lon: number;
  lat: number;
  radius: number;
}

export interface Projected {
  x: number;
  y: number;
  /** False on the far side of the globe. */
  visible: boolean;
}

export const GLOBE_RADIUS = 150;

const RAD = Math.PI / 180;

/**
Orthographic projection of a point onto the disc, centred on (0, 0) with north
up, so y grows southwards as it does in SVG.
*/
export function project(lon: number, lat: number, view: GlobeView): Projected {
  const phi = lat * RAD;
  const phi0 = view.lat * RAD;
  const dLambda = (lon - view.lon) * RAD;
  const cosC =
    Math.sin(phi0) * Math.sin(phi) +
    Math.cos(phi0) * Math.cos(phi) * Math.cos(dLambda);
  return {
    x: view.radius * Math.cos(phi) * Math.sin(dLambda),
    y:
      -view.radius *
      (Math.cos(phi0) * Math.sin(phi) -
        Math.sin(phi0) * Math.cos(phi) * Math.cos(dLambda)),
    visible: cosC >= 0,
  };
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Joins projected points into path data, lifting the pen wherever the line goes out of sight. */
function trace(points: readonly LonLat[], view: GlobeView): string[] {
  const runs: string[] = [];
  let run: string[] = [];
  for (const [lon, lat] of points) {
    const p = project(lon, lat, view);
    if (!p.visible) {
      if (run.length > 1) runs.push(`M${run.join("L")}`);
      run = [];
      continue;
    }
    run.push(`${round(p.x)} ${round(p.y)}`);
  }
  if (run.length > 1) runs.push(`M${run.join("L")}`);
  return runs;
}

/** Meridians and parallels every 30 degrees, as path data for the near side. */
export function graticulePaths(view: GlobeView): string[] {
  const lines: LonLat[][] = [];
  for (let lon = -180; lon < 180; lon += 30) {
    const meridian: LonLat[] = [];
    for (let lat = -90; lat <= 90; lat += 5) meridian.push([lon, lat]);
    lines.push(meridian);
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const parallel: LonLat[] = [];
    for (let lon = -180; lon <= 180; lon += 5) parallel.push([lon, lat]);
    lines.push(parallel);
  }
  return lines.flatMap((line) => trace(line, view));
}

/**
A closed coastline as path data. A ring that is wholly on the near side is
closed; one that goes round the back is drawn as open pieces.
*/
export function outlinePath(ring: readonly LonLat[], view: GlobeView): string {
  const allVisible = ring.every(
    ([lon, lat]) => project(lon, lat, view).visible
  );
  const pieces = trace(allVisible ? ring : [...ring, ring[0] as LonLat], view);
  return allVisible ? `${pieces.join("")}Z` : pieces.join("");
}

/** A very rough Africa, drawn by hand. */
export const AFRICA: readonly LonLat[] = [
  [-6, 36],
  [10, 37],
  [11, 33],
  [20, 31],
  [25, 32],
  [32, 31],
  [34, 28],
  [38, 18],
  [43, 12],
  [51, 11],
  [48, 5],
  [42, -1],
  [40, -6],
  [40, -11],
  [41, -15],
  [35, -24],
  [33, -29],
  [28, -33],
  [20, -35],
  [18, -33],
  [15, -27],
  [12, -17],
  [13, -12],
  [9, -1],
  [9, 4],
  [5, 6],
  [-1, 5],
  [-8, 4],
  [-13, 8],
  [-17, 14],
  [-17, 21],
  [-13, 27],
  [-10, 30],
];

/** A very rough Europe, out to the Urals, drawn by hand. */
export const EUROPE: readonly LonLat[] = [
  [-9, 43],
  [-9, 38],
  [-6, 36.5],
  [-2, 37],
  [3, 42],
  [8, 44],
  [12, 44],
  [16, 39],
  [18, 40],
  [13, 45],
  [19, 42],
  [23, 37],
  [26, 41],
  [29, 41],
  [28, 44],
  [33, 45],
  [38, 47],
  [41, 43],
  [48, 43],
  [52, 47],
  [60, 50],
  [60, 68],
  [44, 68],
  [40, 66],
  [33, 69],
  [26, 71],
  [16, 69],
  [10, 63],
  [5, 59],
  [8, 58],
  [11, 59],
  [12, 56],
  [16, 56],
  [18, 60],
  [22, 65.5],
  [25, 65],
  [21, 61],
  [23, 60],
  [30, 60],
  [24, 59],
  [21, 57],
  [21, 55],
  [14, 54],
  [11, 54],
  [9, 57],
  [8, 54],
  [4, 52],
  [2, 51],
  [-2, 49],
  [-5, 48],
  [-2, 47],
];

export interface OldName {
  /** The name as the globe printed it, one entry per line. */
  lines: readonly string[];
  lon: number;
  lat: number;
  /** Where the text sits from its dot, in SVG units. */
  dx: number;
  dy: number;
  anchor: "start" | "middle" | "end";
}

/**
Countries on a globe from 1989 that have since gone or changed their names.
South West Africa was printed in South Africa's colour, as the old globes did.
*/
export const OLD_NAMES: readonly OldName[] = [
  { lines: ["USSR"], lon: 45, lat: 57, dx: 8, dy: -8, anchor: "start" },
  {
    lines: ["East Germany"],
    lon: 12.5,
    lat: 52.5,
    dx: -18,
    dy: -24,
    anchor: "end",
  },
  {
    lines: ["West Germany"],
    lon: 8.5,
    lat: 50.5,
    dx: -26,
    dy: 4,
    anchor: "end",
  },
  {
    lines: ["Czechoslovakia"],
    lon: 17.5,
    lat: 49.5,
    dx: 24,
    dy: 6,
    anchor: "start",
  },
  {
    lines: ["Yugoslavia"],
    lon: 19.5,
    lat: 44,
    dx: 22,
    dy: 18,
    anchor: "start",
  },
  {
    lines: ["South West Africa", "(S. Afr.)"],
    lon: 17,
    lat: -22,
    dx: -12,
    dy: 2,
    anchor: "end",
  },
];

export interface PlacedName {
  lines: readonly string[];
  /** The dot on the country. */
  dot: readonly [number, number];
  /** The first line's baseline start. */
  text: readonly [number, number];
  anchor: OldName["anchor"];
}

/** Places the names on the near side of the globe, each tied to its dot. */
export function placeNames(view: GlobeView): PlacedName[] {
  return OLD_NAMES.flatMap((name) => {
    const p = project(name.lon, name.lat, view);
    if (!p.visible) return [];
    return [
      {
        lines: name.lines,
        dot: [round(p.x), round(p.y)],
        text: [round(p.x + name.dx), round(p.y + name.dy)],
        anchor: name.anchor,
      },
    ];
  });
}

/** The view at `t` (0 to 1) of the globe's slow turn eastwards. */
export function globeView(t: number): GlobeView {
  const clamped = Math.min(Math.max(t, 0), 1);
  return { lon: 5 + 20 * clamped, lat: 28, radius: GLOBE_RADIUS };
}
