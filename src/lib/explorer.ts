export interface FileEntry {
  name: string;
  date: string;
  minutes: number;
}

export type SortKey = "name" | "date" | "length";

/** A sorted copy: names A to Z, then newest and longest first. */
export function sortFiles(files: FileEntry[], key: SortKey): FileEntry[] {
  const sorted = [...files];
  sorted.sort((a, b) => {
    if (key === "name") {
      return a.name.localeCompare(b.name);
    }
    if (key === "date") {
      return b.date.localeCompare(a.date);
    }
    return b.minutes - a.minutes;
  });
  return sorted;
}
