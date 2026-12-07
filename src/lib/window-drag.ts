export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Offset {
  x: number;
  y: number;
}

/** The screens that get the fixed desktop; keep equal to the query in `desktop.css`. */
export const DRAG_QUERY = "(min-width: 1001px) and (min-height: 640px)";

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/**
 * Limits how far a window can be moved from its place in the layout (`base`,
 * measured with no offset) so its title bar can always be reached: it stays
 * inside `bounds` vertically and at least `keep` pixels of it stay inside
 * horizontally.
 */
export function clampOffset(
  offset: Offset,
  base: Rect,
  bounds: Rect,
  bar = 40,
  keep = 96
): Offset {
  const minX = bounds.left + keep - (base.left + base.width);
  const maxX = bounds.left + bounds.width - keep - base.left;
  const minY = bounds.top - base.top;
  const maxY = bounds.top + bounds.height - bar - base.top;
  return {
    x: clamp(offset.x, minX, maxX),
    y: clamp(offset.y, minY, maxY),
  };
}

const STEPS: Record<string, Offset> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

/** The move for an arrow key, or nothing for any other key. */
export function stepFromKey(key: string, size: number): Offset | undefined {
  const unit = STEPS[key];
  return unit ? { x: unit.x * size, y: unit.y * size } : undefined;
}
