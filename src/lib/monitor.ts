export interface YearRow {
  year: number;
  count: number;
  /** 0 to 100, relative to the busiest year, for the width of a bar. */
  share: number;
}

/** Posts per UTC year from the first to the last year, years without posts included. */
export function postsPerYear(dates: readonly Date[]): YearRow[] {
  if (dates.length === 0) {
    return [];
  }
  const counts = new Map<number, number>();
  for (const date of dates) {
    const year = date.getUTCFullYear();
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  const years = [...counts.keys()];
  const first = Math.min(...years);
  const last = Math.max(...years);
  const busiest = Math.max(...counts.values());
  return Array.from({ length: last - first + 1 }, (_, index) => {
    const year = first + index;
    const count = counts.get(year) ?? 0;
    return { year, count, share: Math.round((count / busiest) * 100) };
  });
}

export function describeViewport(width: number, height: number): string {
  return `${width} by ${height} px`;
}

export function describeView(view: string | undefined): string {
  if (view === "desktop") {
    return "Desktop";
  }
  return view === "plain" ? "Plain" : "Unknown";
}

/** The system asks for less motion, or the Settings window always reduces it. */
export function prefersReducedMotion(
  systemReduces: boolean,
  setting: string | undefined
): boolean {
  return systemReduces || setting === "reduce";
}
