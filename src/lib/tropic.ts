import { heightAt, LANDMARKS, type Point } from "./island";

/**
The raised island's colour for each contour layer, from the beach to the
summit, as token names in tokens.css. The flat map keeps its survey tints.
*/
export const TROPIC_LAYERS = [
  "--tropic-sand",
  "--tropic-grass",
  "--tropic-jungle",
  "--tropic-jungle",
  "--tropic-canopy",
  "--tropic-rock",
  "--tropic-peak",
] as const;

/** Height below sea level where the water stops getting darker. */
const OPEN_WATER = 0.16;

/** How deep the water looks at a height: 0 at the shore and on land, 1 in open water. */
export function seaDepth(height: number): number {
  const t = Math.min(1, Math.max(0, -height / OPEN_WATER));
  return t * t * (3 - 2 * t);
}

export type Vec3 = readonly [number, number, number];

/**
Where a sun in the direction `light` shines back off the water (y = 0) to an
eye at `eye`, as an [x, z] point. Null when the eye is under the water or the
sun is below the horizon.
*/
export function glintPoint(eye: Vec3, light: Vec3): Point | null {
  if (eye[1] <= 0 || light[1] <= 0) return null;
  const s = eye[1] / light[1];
  return [eye[0] + s * light[0], eye[2] + s * light[2]];
}

/** The unit direction of a sun whose glint, seen from `eye`, lands on `glint`. */
export function sunFor(eye: Vec3, [x, z]: Point): Vec3 {
  const direction = [x - eye[0], eye[1], z - eye[2]] as const;
  const length = Math.hypot(...direction);
  return [direction[0] / length, direction[1] / length, direction[2] / length];
}

/** Palms grow from just above the waterline to the lower slopes. */
export const PALM_HEIGHTS = [0.015, 0.26] as const;
const PALM_REACH = 0.24;
const PALM_GAP = 0.055;
const LANDMARK_GAP = 0.085;
const STEP = 0.015;

/**
Up to `count` spots for palms near the given points: on low land, clear of
every landmark and of each other, nearest first. The same every time.
*/
export function palmSpots(near: readonly Point[], count: number): Point[] {
  const reach = (x: number, y: number) =>
    Math.min(...near.map(([nx, ny]) => Math.hypot(x - nx, y - ny)));
  const candidates: { spot: Point; distance: number }[] = [];
  for (let x = -1; x <= 1; x += STEP) {
    for (let y = -0.7; y <= 0.7; y += STEP) {
      const distance = reach(x, y);
      if (distance > PALM_REACH) continue;
      const height = heightAt(x, y);
      if (height < PALM_HEIGHTS[0] || height > PALM_HEIGHTS[1]) continue;
      const clear = LANDMARKS.every(
        (landmark) => Math.hypot(x - landmark.x, y - landmark.y) > LANDMARK_GAP
      );
      if (clear) candidates.push({ spot: [x, y], distance });
    }
  }
  candidates.sort((a, b) => a.distance - b.distance);
  const spots: Point[] = [];
  for (const { spot } of candidates) {
    if (spots.length === count) break;
    const apart = spots.every(
      ([sx, sy]) => Math.hypot(spot[0] - sx, spot[1] - sy) > PALM_GAP
    );
    if (apart) spots.push(spot);
  }
  return spots;
}
