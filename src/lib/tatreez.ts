/**
A tatreez star, after the cross-stitch embroidery of Palestine, for the Malak
page (`Tatreez.astro`) and its share image (`og/[slug].png.ts`). Satori cannot
import an `.astro` file, so both read these values. The star is two nested
eight-pointed outlines, like contour rings, with a small cross at the centre.
*/
export interface Stitch {
  /** Grid column, with 0 at the centre. */
  readonly x: number;
  /** Grid row, with 0 at the centre. */
  readonly y: number;
  readonly tone: "ink" | "accent";
}

/** The grid reaches this many stitches from the centre. */
const RADIUS = 8;

/** The width of one grid cell, in drawing units. */
export const TATREEZ_CELL = 12;

/** Half the width of a stitch, in drawing units. */
const HALF_STITCH = 4;

const EXTENT = (RADIUS + 1) * TATREEZ_CELL;

export const TATREEZ_VIEWBOX = `${-EXTENT} ${-EXTENT} ${EXTENT * 2} ${EXTENT * 2}`;

/** An eight-pointed star: a square and a diamond laid over each other. */
const inStar = (x: number, y: number, square: number, diamond: number) =>
  Math.max(Math.abs(x), Math.abs(y)) <= square ||
  Math.abs(x) + Math.abs(y) <= diamond;

const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** Whether a cell is on the edge of a star: in it, with a neighbour outside. */
function onOutline(x: number, y: number, square: number, diamond: number) {
  return (
    inStar(x, y, square, diamond) &&
    NEIGHBOURS.some(([dx, dy]) => !inStar(x + dx, y + dy, square, diamond))
  );
}

function stitchAt(x: number, y: number): Stitch["tone"] | undefined {
  if (onOutline(x, y, 5, 8)) {
    return "ink";
  }
  if (onOutline(x, y, 3, 5) || Math.abs(x) + Math.abs(y) <= 1) {
    return "accent";
  }
  return undefined;
}

export const TATREEZ_STITCHES: readonly Stitch[] = (() => {
  const stitches: Stitch[] = [];
  for (let y = -RADIUS; y <= RADIUS; y++) {
    for (let x = -RADIUS; x <= RADIUS; x++) {
      const tone = stitchAt(x, y);
      if (tone) {
        stitches.push({ x, y, tone });
      }
    }
  }
  return stitches;
})();

/** The path that draws each stitch as a cross of two strokes. */
export function stitchesPath(stitches: readonly Stitch[]): string {
  return stitches
    .map(({ x, y }) => {
      const cx = x * TATREEZ_CELL;
      const cy = y * TATREEZ_CELL;
      const h = HALF_STITCH;
      return `M${cx - h},${cy - h}L${cx + h},${cy + h}M${cx + h},${cy - h}L${cx - h},${cy + h}`;
    })
    .join("");
}

export const TATREEZ_INK = stitchesPath(
  TATREEZ_STITCHES.filter((s) => s.tone === "ink")
);

export const TATREEZ_ACCENT = stitchesPath(
  TATREEZ_STITCHES.filter((s) => s.tone === "accent")
);
