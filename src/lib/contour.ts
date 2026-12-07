/**
The contour hill drawn on the home page (`Contour.astro`) and on every share
image (`og/[slug].png.ts`). Satori cannot import an `.astro` file, so both read
these values and the two drawings cannot drift apart.
*/
export const CONTOUR_VIEWBOX = "-240 -230 480 460";

export const HILL =
  "M-120,-20 C-130,-90 -50,-150 30,-140 C110,-130 160,-70 150,0 C140,80 70,140 -10,135 C-90,130 -110,50 -120,-20 Z";

/** One closed ring per entry: x offset, y offset, scale. */
export const RINGS = [
  [-10, -10, 1.45],
  [-6, -8, 1.22],
  [0, -4, 1],
  [8, 0, 0.8],
  [16, 4, 0.6],
  [22, 8, 0.4],
  [28, 12, 0.2],
] as const;

/** The survey-mark triangle at the summit. */
export const SUMMIT = "M28,2 l8,-14 l8,14 z";

export const COORDINATES = "25.75° S · 28.23° E · Pretoria";

/** The `transform` attribute that places one ring. */
export function ringTransform([x, y, scale]: (typeof RINGS)[number]): string {
  return `translate(${x} ${y}) scale(${scale})`;
}
