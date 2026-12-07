import { describe, expect, it } from "vitest";
import { clampOffset, DRAG_QUERY, type Rect, stepFromKey } from "./window-drag";

const bounds: Rect = { left: 0, top: 0, width: 1000, height: 700 };
const base: Rect = { left: 200, top: 100, width: 400, height: 300 };

describe("clampOffset", () => {
  it("leaves an offset that keeps the window on the desktop", () => {
    expect(clampOffset({ x: 50, y: -40 }, base, bounds)).toEqual({
      x: 50,
      y: -40,
    });
  });

  it("keeps the title bar below the top edge", () => {
    expect(clampOffset({ x: 0, y: -500 }, base, bounds).y).toBe(-100);
  });

  it("keeps the title bar above the panel", () => {
    expect(clampOffset({ x: 0, y: 900 }, base, bounds, 40).y).toBe(560);
  });

  it("keeps some of the window on screen at the left", () => {
    expect(clampOffset({ x: -2000, y: 0 }, base, bounds, 40, 100).x).toBe(-500);
  });

  it("keeps some of the window on screen at the right", () => {
    expect(clampOffset({ x: 2000, y: 0 }, base, bounds, 40, 100).x).toBe(700);
  });

  it("respects bounds that do not start at the origin", () => {
    const shifted: Rect = { left: 100, top: 50, width: 800, height: 600 };
    expect(clampOffset({ x: 0, y: -500 }, base, shifted).y).toBe(-50);
  });
});

describe("stepFromKey", () => {
  it("maps the arrow keys to a step", () => {
    expect(stepFromKey("ArrowLeft", 16)).toEqual({ x: -16, y: 0 });
    expect(stepFromKey("ArrowRight", 16)).toEqual({ x: 16, y: 0 });
    expect(stepFromKey("ArrowUp", 16)).toEqual({ x: 0, y: -16 });
    expect(stepFromKey("ArrowDown", 16)).toEqual({ x: 0, y: 16 });
  });

  it("ignores other keys", () => {
    expect(stepFromKey("a", 16)).toBeUndefined();
  });
});

describe("DRAG_QUERY", () => {
  it("matches the fixed desktop in desktop.css", () => {
    expect(DRAG_QUERY).toBe("(min-width: 1001px) and (min-height: 640px)");
  });
});
