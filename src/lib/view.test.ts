import { describe, expect, it } from "vitest";
import { resolveView } from "./view";

describe("resolveView", () => {
  it("gives plain only for the exact word", () => {
    expect(resolveView("plain", null)).toBe("plain");
    expect(resolveView(null, "plain")).toBe("plain");
    expect(resolveView("Plain", null)).toBe("desktop");
    expect(resolveView("foo", null)).toBe("desktop");
    expect(resolveView("", null)).toBe("desktop");
  });

  it("defaults to desktop", () => {
    expect(resolveView(null, null)).toBe("desktop");
    expect(resolveView(null, "desktop")).toBe("desktop");
    expect(resolveView(null, "garbage")).toBe("desktop");
  });

  it("lets the query win over the stored choice", () => {
    expect(resolveView("desktop", "plain")).toBe("desktop");
    expect(resolveView("plain", "desktop")).toBe("plain");
    expect(resolveView("foo", "plain")).toBe("desktop");
  });
});
