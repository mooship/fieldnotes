export const RELEASE_NAME = "Petrichor";
export const RELEASE_VERSION = "1.0";

const FIRST_CODENAME_YEAR = 2026;

/** One name per year, from 2026, then round again. */
export const CODENAMES = [
  "Drizzle",
  "Mizzle",
  "Downpour",
  "Cloudburst",
  "Monsoon",
  "Squall",
] as const;

export function codenameForYear(year: number): string {
  const offset = Math.max(0, year - FIRST_CODENAME_YEAR);
  return CODENAMES[offset % CODENAMES.length];
}

/** `buildDate` is an ISO string injected at build time. */
export function releaseLine(buildDate: string): string {
  const year = new Date(buildDate).getUTCFullYear();
  const codename = codenameForYear(
    Number.isNaN(year) ? FIRST_CODENAME_YEAR : year
  );
  return `${RELEASE_NAME} ${RELEASE_VERSION} (${codename})`;
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function formatBuildDate(buildDate: string): string {
  const date = new Date(buildDate);
  return Number.isNaN(date.getTime()) ? "unknown" : dateFormat.format(date);
}
