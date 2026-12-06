import type { StorageLike } from "./settings";

export type SizeId = "small" | "medium" | "large";

export interface SizeSpec {
  id: SizeId;
  name: string;
  rows: number;
  cols: number;
  rocks: number;
}

export const SIZES: readonly SizeSpec[] = [
  { id: "small", name: "Small", rows: 8, cols: 8, rocks: 10 },
  { id: "medium", name: "Medium", rows: 12, cols: 12, rocks: 24 },
  { id: "large", name: "Large", rows: 16, cols: 16, rocks: 48 },
];

export const BEST_STORAGE_KEY = "timothybrits-digsite-best";

export type Random = () => number;

export type Status = "ready" | "playing" | "won" | "lost";

export interface Cell {
  rock: boolean;
  dug: boolean;
  flagged: boolean;
  count: number;
}

export interface Board {
  rows: number;
  cols: number;
  rocks: number;
  cells: Cell[];
  status: Status;
  dug: number;
  flags: number;
  blown?: number;
}

type Grid = Pick<Board, "rows" | "cols">;

export type TileState =
  | "covered"
  | "flagged"
  | "dug"
  | "rock"
  | "blown"
  | "wrong"
  | "fossil";

export type Best = Partial<Record<SizeId, number>>;

export function sizeById(id: string): SizeSpec {
  return SIZES.find((size) => size.id === id) ?? SIZES[0];
}

export function parseSize(value: string | null): SizeId {
  return sizeById(value ?? "").id;
}

/** Phones narrower than the large grid's tiles allow cannot fit it. */
export function allowedSizes(narrow: boolean): SizeSpec[] {
  return narrow ? SIZES.filter((size) => size.id !== "large") : [...SIZES];
}

/** A small seeded generator (mulberry32), so a board can be reproduced. */
export function seededRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function createBoard(spec: SizeSpec): Board {
  return {
    rows: spec.rows,
    cols: spec.cols,
    rocks: spec.rocks,
    cells: Array.from({ length: spec.rows * spec.cols }, () => ({
      rock: false,
      dug: false,
      flagged: false,
      count: 0,
    })),
    status: "ready",
    dug: 0,
    flags: 0,
  };
}

export function neighboursOf(grid: Grid, index: number): number[] {
  const row = Math.floor(index / grid.cols);
  const col = index % grid.cols;
  const found: number[] = [];
  for (let dRow = -1; dRow <= 1; dRow += 1) {
    for (let dCol = -1; dCol <= 1; dCol += 1) {
      const nextRow = row + dRow;
      const nextCol = col + dCol;
      const inside =
        nextRow >= 0 &&
        nextRow < grid.rows &&
        nextCol >= 0 &&
        nextCol < grid.cols;
      if (inside && (dRow !== 0 || dCol !== 0)) {
        found.push(nextRow * grid.cols + nextCol);
      }
    }
  }
  return found;
}

/**
Where the rocks go: anywhere except the first dig and the tiles around it, so
the first dig is safe and always opens an area.
*/
export function rockSites(
  grid: Grid & { rocks: number },
  safeIndex: number,
  random: Random
): number[] {
  const kept = new Set([safeIndex, ...neighboursOf(grid, safeIndex)]);
  const open = Array.from(
    { length: grid.rows * grid.cols },
    (_, index) => index
  ).filter((index) => !kept.has(index));
  for (let at = 0; at < grid.rocks; at += 1) {
    const other = at + Math.floor(random() * (open.length - at));
    [open[at], open[other]] = [open[other], open[at]];
  }
  return open.slice(0, grid.rocks).sort((a, b) => a - b);
}

export function plantRocks(board: Board, sites: readonly number[]): void {
  for (const site of sites) {
    board.cells[site].rock = true;
  }
  board.cells.forEach((cell, index) => {
    cell.count = neighboursOf(board, index).filter(
      (next) => board.cells[next].rock
    ).length;
  });
  board.status = "playing";
}

function lose(board: Board, index: number, changed: Set<number>): void {
  board.status = "lost";
  board.blown = index;
  board.cells.forEach((cell, at) => {
    if (cell.rock || cell.flagged) {
      changed.add(at);
    }
  });
}

function open(board: Board, start: number, changed: Set<number>): void {
  if (board.cells[start].rock) {
    lose(board, start, changed);
    return;
  }
  const queue = [start];
  while (queue.length > 0) {
    const index = queue.pop() as number;
    const cell = board.cells[index];
    if (cell.dug || cell.flagged) {
      continue;
    }
    cell.dug = true;
    board.dug += 1;
    changed.add(index);
    if (cell.count === 0) {
      queue.push(...neighboursOf(board, index));
    }
  }
}

function settle(board: Board, changed: Set<number>): number[] {
  if (
    board.status === "playing" &&
    board.dug === board.rows * board.cols - board.rocks
  ) {
    board.status = "won";
    board.cells.forEach((cell, index) => {
      if (cell.rock) {
        if (!cell.flagged) {
          cell.flagged = true;
          board.flags += 1;
        }
        changed.add(index);
      }
    });
  }
  return [...changed];
}

const finished = (board: Board) =>
  board.status === "won" || board.status === "lost";

/** Digs one tile and returns the tiles whose look changed. */
export function dig(board: Board, index: number, random: Random): number[] {
  const cell = board.cells[index];
  if (finished(board) || cell.dug || cell.flagged) {
    return [];
  }
  if (board.status === "ready") {
    plantRocks(board, rockSites(board, index, random));
  }
  const changed = new Set<number>();
  open(board, index, changed);
  return settle(board, changed);
}

export function toggleFlag(board: Board, index: number): boolean {
  const cell = board.cells[index];
  if (finished(board) || cell.dug) {
    return false;
  }
  cell.flagged = !cell.flagged;
  board.flags += cell.flagged ? 1 : -1;
  return true;
}

/** Digs every unflagged neighbour of a dug number whose flags match it. */
export function chord(board: Board, index: number): number[] {
  const cell = board.cells[index];
  if (board.status !== "playing" || !cell.dug || cell.count === 0) {
    return [];
  }
  const around = neighboursOf(board, index);
  const flagged = around.filter((next) => board.cells[next].flagged).length;
  if (flagged !== cell.count) {
    return [];
  }
  const changed = new Set<number>();
  for (const next of around) {
    const target = board.cells[next];
    if (board.status === "playing" && !target.dug && !target.flagged) {
      open(board, next, changed);
    }
  }
  return settle(board, changed);
}

export function rocksLeft(board: Board): number {
  return board.rocks - board.flags;
}

export function tileState(board: Board, index: number): TileState {
  const cell = board.cells[index];
  if (board.status === "won" && cell.rock) {
    return "fossil";
  }
  if (board.status === "lost") {
    if (index === board.blown) {
      return "blown";
    }
    if (cell.flagged) {
      return cell.rock ? "flagged" : "wrong";
    }
    if (cell.rock) {
      return "rock";
    }
  }
  if (cell.dug) {
    return "dug";
  }
  return cell.flagged ? "flagged" : "covered";
}

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/** What a screen reader says for a tile: its place, then its state. */
export function describeTile(board: Board, index: number): string {
  const place = `row ${Math.floor(index / board.cols) + 1}, column ${
    (index % board.cols) + 1
  }`;
  const state = tileState(board, index);
  const { count } = board.cells[index];
  const words: Record<Exclude<TileState, "dug">, string> = {
    covered: "covered",
    flagged: "flagged",
    rock: "rock",
    blown: "rock, you dug here",
    wrong: "flagged, not a rock",
    fossil: "fossil bone",
  };
  if (state === "dug") {
    return `${place}, dug, ${
      count === 0 ? "no rocks" : plural(count, "rock")
    } nearby`;
  }
  return `${place}, ${words[state]}`;
}

const MOVES: Record<string, (grid: Grid, index: number) => number> = {
  ArrowLeft: (grid, index) => (index % grid.cols === 0 ? index : index - 1),
  ArrowRight: (grid, index) =>
    index % grid.cols === grid.cols - 1 ? index : index + 1,
  ArrowUp: (grid, index) => (index < grid.cols ? index : index - grid.cols),
  ArrowDown: (grid, index) =>
    index + grid.cols >= grid.rows * grid.cols ? index : index + grid.cols,
  Home: (grid, index) => index - (index % grid.cols),
  End: (grid, index) => index - (index % grid.cols) + grid.cols - 1,
};

/** Where the roving focus goes for an arrow, Home or End key. */
export function moveIndex(grid: Grid, index: number, key: string): number {
  return MOVES[key]?.(grid, index) ?? index;
}

export function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

export function rocksLeftText(left: number): string {
  return left < 0
    ? `${plural(-left, "flag")} too many`
    : `${plural(left, "rock")} left`;
}

/** The live region speaks every tenth flag change, not each one. */
export function flagAnnouncementDue(changes: number): boolean {
  return changes > 0 && changes % 10 === 0;
}

export function parseBest(raw: string | null): Best {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? "null");
  } catch {
    return {};
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return {};
  }
  const best: Best = {};
  for (const { id } of SIZES) {
    const seconds = (data as Record<string, unknown>)[id];
    if (
      typeof seconds === "number" &&
      Number.isInteger(seconds) &&
      seconds > 0
    ) {
      best[id] = seconds;
    }
  }
  return best;
}

export function recordBest(
  best: Best,
  size: SizeId,
  seconds: number
): { best: Best; improved: boolean } {
  const previous = best[size];
  const improved = previous === undefined || seconds < previous;
  return { best: improved ? { ...best, [size]: seconds } : best, improved };
}

/** Storage can be blocked: best times then last for this page only. */
export function readBest(storage: StorageLike | undefined): Best {
  try {
    return parseBest(storage?.getItem(BEST_STORAGE_KEY) ?? null);
  } catch {
    return {};
  }
}

export function saveBest(storage: StorageLike | undefined, best: Best): void {
  try {
    storage?.setItem(BEST_STORAGE_KEY, JSON.stringify(best));
  } catch {
    return;
  }
}
