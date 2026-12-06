import { describe, expect, it } from "vitest";
import {
  CODENAMES,
  codenameForYear,
  formatBuildDate,
  RELEASE_NAME,
  RELEASE_VERSION,
  releaseLine,
} from "./release";

describe("codenameForYear", () => {
  it("names 2026 Drizzle", () => {
    expect(codenameForYear(2026)).toBe("Drizzle");
  });

  it("moves down the list one year at a time", () => {
    expect(codenameForYear(2027)).toBe(CODENAMES[1]);
    expect(codenameForYear(2026 + CODENAMES.length - 1)).toBe(
      CODENAMES[CODENAMES.length - 1]
    );
  });

  it("starts the list again after the last name", () => {
    expect(codenameForYear(2026 + CODENAMES.length)).toBe("Drizzle");
  });

  it("uses the first name for years before the list begins", () => {
    expect(codenameForYear(2019)).toBe("Drizzle");
  });

  it("lists each name once", () => {
    expect(new Set(CODENAMES).size).toBe(CODENAMES.length);
  });
});

describe("releaseLine", () => {
  it("joins name, version and the codename for the build year", () => {
    expect(releaseLine("2026-12-06T10:00:00.000Z")).toBe(
      `${RELEASE_NAME} ${RELEASE_VERSION} (Drizzle)`
    );
    expect(releaseLine("2027-03-01T00:00:00.000Z")).toBe(
      `Petrichor 1.0 (${CODENAMES[1]})`
    );
  });

  it("reads the year in UTC so a build near midnight does not drift", () => {
    expect(releaseLine("2026-12-31T23:59:59.000Z")).toContain("Drizzle");
    expect(releaseLine("2027-01-01T00:00:00.000Z")).toContain(CODENAMES[1]);
  });

  it("falls back to the first codename for a date it cannot read", () => {
    expect(releaseLine("not a date")).toBe("Petrichor 1.0 (Drizzle)");
  });
});

describe("formatBuildDate", () => {
  it("writes the day, month name and year in UTC", () => {
    expect(formatBuildDate("2026-12-06T22:30:00.000Z")).toBe("6 December 2026");
    expect(formatBuildDate("2027-01-01T00:00:00.000Z")).toBe("1 January 2027");
  });

  it("says so when the date cannot be read", () => {
    expect(formatBuildDate("not a date")).toBe("unknown");
  });
});
