import { describe, expect, it } from "vitest";
import {
  allowedSizes,
  BEST_STORAGE_KEY,
  type Board,
  chord,
  createBoard,
  describeTile,
  dig,
  flagAnnouncementDue,
  formatTime,
  moveIndex,
  neighboursOf,
  parseBest,
  parseSize,
  plantRocks,
  readBest,
  recordBest,
  rockSites,
  rocksLeft,
  rocksLeftText,
  SIZES,
  saveBest,
  seededRandom,
  sizeById,
  tileState,
  toggleFlag,
} from "./digsite";

const small = sizeById("small");

/** A 4 by 4 board with rocks planted at the given places, for readable tests. */
function board(rocks: number[], rows = 4, cols = 4): Board {
  const made = createBoard({
    id: "small",
    name: "Test",
    rows,
    cols,
    rocks: rocks.length,
  });
  plantRocks(made, rocks);
  return made;
}

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
}

describe("sizes", () => {
  it("lists the three sizes with their rock counts", () => {
    expect(
      SIZES.map((size) => [size.id, size.rows, size.cols, size.rocks])
    ).toEqual([
      ["small", 8, 8, 10],
      ["medium", 12, 12, 24],
      ["large", 16, 16, 48],
    ]);
  });

  it("finds a size by id and falls back to small", () => {
    expect(sizeById("large").rocks).toBe(48);
    expect(sizeById("nonsense")).toBe(small);
  });

  it("parses a stored size name", () => {
    expect(parseSize("medium")).toBe("medium");
    expect(parseSize("huge")).toBe("small");
    expect(parseSize(null)).toBe("small");
  });

  it("hides the large size on narrow screens only", () => {
    expect(allowedSizes(false).map((size) => size.id)).toEqual([
      "small",
      "medium",
      "large",
    ]);
    expect(allowedSizes(true).map((size) => size.id)).toEqual([
      "small",
      "medium",
    ]);
  });
});

describe("seededRandom", () => {
  it("gives the same sequence for the same seed", () => {
    const first = seededRandom(7);
    const second = seededRandom(7);
    const a = [first(), first(), first()];
    expect(a).toEqual([second(), second(), second()]);
  });

  it("stays between 0 and 1 and differs between seeds", () => {
    const random = seededRandom(1);
    for (let index = 0; index < 200; index += 1) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
    expect(seededRandom(1)()).not.toBe(seededRandom(2)());
  });
});

describe("createBoard", () => {
  it("starts covered, empty and ready", () => {
    const made = createBoard(small);
    expect(made.cells).toHaveLength(64);
    expect(made.status).toBe("ready");
    expect(made.dug).toBe(0);
    expect(made.flags).toBe(0);
    expect(made.cells.every((cell) => !cell.rock && !cell.dug)).toBe(true);
  });
});

describe("neighboursOf", () => {
  it("has eight neighbours in the middle, five on an edge, three in a corner", () => {
    const made = createBoard(small);
    expect(neighboursOf(made, 27)).toHaveLength(8);
    expect(neighboursOf(made, 3)).toHaveLength(5);
    expect(neighboursOf(made, 0)).toHaveLength(3);
    expect(neighboursOf(made, 63).sort((a, b) => a - b)).toEqual([54, 55, 62]);
  });

  it("does not wrap round the sides", () => {
    const made = createBoard(small);
    expect(neighboursOf(made, 7)).not.toContain(8);
    expect(neighboursOf(made, 8)).not.toContain(7);
  });
});

describe("rockSites", () => {
  it("places the right number of distinct rocks", () => {
    const sites = rockSites(small, 0, seededRandom(3));
    expect(sites).toHaveLength(10);
    expect(new Set(sites).size).toBe(10);
  });

  it("never uses the first dig or any of its neighbours", () => {
    const board0 = createBoard(small);
    for (const safe of [0, 7, 27, 36, 63]) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const sites = rockSites(small, safe, seededRandom(seed));
        const protectedCells = [safe, ...neighboursOf(board0, safe)];
        expect(sites.some((site) => protectedCells.includes(site))).toBe(false);
      }
    }
  });

  it("is repeatable for a seed and varies between seeds", () => {
    expect(rockSites(small, 5, seededRandom(9))).toEqual(
      rockSites(small, 5, seededRandom(9))
    );
    expect(rockSites(small, 5, seededRandom(9))).not.toEqual(
      rockSites(small, 5, seededRandom(10))
    );
  });
});

describe("plantRocks", () => {
  it("counts the rocks next to every tile", () => {
    const made = board([0, 1]);
    expect(made.cells[4].count).toBe(2);
    expect(made.cells[5].count).toBe(2);
    expect(made.cells[2].count).toBe(1);
    expect(made.cells[15].count).toBe(0);
    expect(made.cells[0].rock).toBe(true);
    expect(made.status).toBe("playing");
  });
});

describe("dig", () => {
  it("makes the first dig safe and opens an area", () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const made = createBoard(small);
      const changed = dig(made, 27, seededRandom(seed));
      expect(made.status).toBe("playing");
      expect(made.cells[27].rock).toBe(false);
      expect(made.cells[27].count).toBe(0);
      expect(changed.length).toBeGreaterThan(1);
      expect(made.dug).toBe(changed.length);
    }
  });

  it("opens a numbered tile on its own", () => {
    const made = board([0]);
    expect(dig(made, 1, seededRandom(1))).toEqual([1]);
    expect(made.cells[1].dug).toBe(true);
    expect(made.dug).toBe(1);
  });

  it("floods through empty tiles and stops at numbers", () => {
    const made = board([0]);
    const changed = dig(made, 15, seededRandom(1));
    expect(changed).toHaveLength(16);
    expect(made.cells[0].dug).toBe(false);
    expect(made.cells[1].dug).toBe(true);
    expect(made.status).toBe("won");
  });

  it("does not open flagged tiles while flooding", () => {
    const made = board([0]);
    toggleFlag(made, 10);
    dig(made, 15, seededRandom(1));
    expect(made.cells[10].dug).toBe(false);
    expect(made.status).toBe("playing");
  });

  it("ignores flagged and already dug tiles", () => {
    const made = board([0]);
    toggleFlag(made, 1);
    expect(dig(made, 1, seededRandom(1))).toEqual([]);
    toggleFlag(made, 1);
    dig(made, 1, seededRandom(1));
    expect(dig(made, 1, seededRandom(1))).toEqual([]);
  });

  it("ignores a flagged first dig", () => {
    const made = createBoard(small);
    toggleFlag(made, 5);
    expect(dig(made, 5, seededRandom(1))).toEqual([]);
    expect(made.status).toBe("ready");
  });

  it("loses on a rock and shows every rock", () => {
    const made = board([0, 5]);
    const changed = dig(made, 0, seededRandom(1));
    expect(made.status).toBe("lost");
    expect(made.blown).toBe(0);
    expect(changed.sort((a, b) => a - b)).toEqual([0, 5]);
    expect(dig(made, 1, seededRandom(1))).toEqual([]);
  });

  it("wins when every safe tile is dug and flags the rocks", () => {
    const made = board([0]);
    for (let index = 1; index < 16; index += 1) {
      dig(made, index, seededRandom(1));
    }
    expect(made.status).toBe("won");
    expect(made.cells[0].flagged).toBe(true);
    expect(made.flags).toBe(1);
    expect(rocksLeft(made)).toBe(0);
  });

  it("reports flags changed by a win among the changed tiles", () => {
    const made = board([0]);
    const changed = dig(made, 15, seededRandom(1));
    expect(made.status).toBe("won");
    expect(changed).toContain(0);
  });
});

describe("toggleFlag", () => {
  it("flags and unflags a covered tile and counts flags", () => {
    const made = board([0]);
    expect(toggleFlag(made, 3)).toBe(true);
    expect(made.flags).toBe(1);
    expect(rocksLeft(made)).toBe(0);
    expect(toggleFlag(made, 3)).toBe(true);
    expect(made.flags).toBe(0);
    expect(rocksLeft(made)).toBe(1);
  });

  it("works before the first dig", () => {
    const made = createBoard(small);
    expect(toggleFlag(made, 3)).toBe(true);
    expect(made.status).toBe("ready");
  });

  it("does nothing on a dug tile or once the game is over", () => {
    const made = board([0]);
    dig(made, 1, seededRandom(1));
    expect(toggleFlag(made, 1)).toBe(false);
    dig(made, 0, seededRandom(1));
    expect(toggleFlag(made, 3)).toBe(false);
  });

  it("allows more flags than rocks", () => {
    const made = board([0]);
    toggleFlag(made, 2);
    toggleFlag(made, 3);
    expect(rocksLeft(made)).toBe(-1);
  });
});

describe("chord", () => {
  it("digs the other neighbours when the flags match the number", () => {
    const made = board([0]);
    dig(made, 1, seededRandom(1));
    toggleFlag(made, 0);
    const changed = chord(made, 1);
    expect(changed.length).toBeGreaterThan(0);
    expect(made.cells[2].dug).toBe(true);
    expect(made.cells[5].dug).toBe(true);
  });

  it("does nothing when the flags do not match the number", () => {
    const made = board([0]);
    dig(made, 1, seededRandom(1));
    expect(chord(made, 1)).toEqual([]);
    toggleFlag(made, 2);
    toggleFlag(made, 4);
    expect(chord(made, 1)).toEqual([]);
    expect(made.status).toBe("playing");
  });

  it("does nothing on a covered tile or an empty tile", () => {
    const made = board([5]);
    expect(chord(made, 15)).toEqual([]);
    dig(made, 15, seededRandom(1));
    expect(made.cells[15].count).toBe(0);
    expect(made.status).toBe("playing");
    expect(chord(made, 15)).toEqual([]);
  });

  it("does nothing once the game is over", () => {
    const lost = board([0, 3]);
    dig(lost, 1, seededRandom(1));
    toggleFlag(lost, 0);
    dig(lost, 3, seededRandom(1));
    expect(lost.status).toBe("lost");
    expect(chord(lost, 1)).toEqual([]);
  });

  it("loses when a flag was in the wrong place", () => {
    const made = board([0]);
    dig(made, 5, seededRandom(1));
    toggleFlag(made, 4);
    chord(made, 5);
    expect(made.status).toBe("lost");
    expect(made.blown).toBe(0);
  });

  it("can win the game", () => {
    const made = board([0]);
    dig(made, 1, seededRandom(1));
    toggleFlag(made, 0);
    chord(made, 1);
    expect(made.status).toBe("won");
    expect(made.cells[0].flagged).toBe(true);
  });
});

describe("tileState and describeTile", () => {
  it("names covered, flagged and dug tiles", () => {
    const made = board([0]);
    expect(tileState(made, 5)).toBe("covered");
    expect(describeTile(made, 5)).toBe("row 2, column 2, covered");
    toggleFlag(made, 5);
    expect(tileState(made, 5)).toBe("flagged");
    expect(describeTile(made, 5)).toBe("row 2, column 2, flagged");
    dig(made, 1, seededRandom(1));
    expect(describeTile(made, 1)).toBe("row 1, column 2, dug, 1 rock nearby");
  });

  it("names empty and plural dug tiles", () => {
    const made = board([0, 2]);
    dig(made, 1, seededRandom(1));
    expect(describeTile(made, 1)).toBe("row 1, column 2, dug, 2 rocks nearby");
    dig(made, 15, seededRandom(1));
    expect(describeTile(made, 15)).toBe(
      "row 4, column 4, dug, no rocks nearby"
    );
  });

  it("shows rocks, the blown tile and wrong flags after a loss", () => {
    const made = board([0, 5]);
    toggleFlag(made, 5);
    toggleFlag(made, 9);
    dig(made, 0, seededRandom(1));
    expect(tileState(made, 0)).toBe("blown");
    expect(describeTile(made, 0)).toBe("row 1, column 1, rock, you dug here");
    expect(tileState(made, 5)).toBe("flagged");
    expect(tileState(made, 9)).toBe("wrong");
    expect(describeTile(made, 9)).toBe("row 3, column 2, flagged, not a rock");
    expect(tileState(made, 12)).toBe("covered");
  });

  it("shows an unflagged rock as a rock after a loss", () => {
    const made = board([0, 5]);
    dig(made, 0, seededRandom(1));
    expect(tileState(made, 5)).toBe("rock");
    expect(describeTile(made, 5)).toBe("row 2, column 2, rock");
  });

  it("shows fossil bones where the rocks were after a win", () => {
    const made = board([0]);
    for (let index = 1; index < 16; index += 1) {
      dig(made, index, seededRandom(1));
    }
    expect(tileState(made, 0)).toBe("fossil");
    expect(describeTile(made, 0)).toBe("row 1, column 1, fossil bone");
  });
});

describe("moveIndex", () => {
  const made = createBoard(small);

  it("moves one tile in the arrow direction", () => {
    expect(moveIndex(made, 27, "ArrowRight")).toBe(28);
    expect(moveIndex(made, 27, "ArrowLeft")).toBe(26);
    expect(moveIndex(made, 27, "ArrowUp")).toBe(19);
    expect(moveIndex(made, 27, "ArrowDown")).toBe(35);
  });

  it("stops at the edges", () => {
    expect(moveIndex(made, 0, "ArrowLeft")).toBe(0);
    expect(moveIndex(made, 0, "ArrowUp")).toBe(0);
    expect(moveIndex(made, 63, "ArrowRight")).toBe(63);
    expect(moveIndex(made, 63, "ArrowDown")).toBe(63);
    expect(moveIndex(made, 7, "ArrowRight")).toBe(7);
  });

  it("jumps to the ends of a row with Home and End", () => {
    expect(moveIndex(made, 27, "Home")).toBe(24);
    expect(moveIndex(made, 27, "End")).toBe(31);
  });

  it("ignores other keys", () => {
    expect(moveIndex(made, 27, "a")).toBe(27);
  });
});

describe("text helpers", () => {
  it("formats a time as minutes and seconds", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(9)).toBe("0:09");
    expect(formatTime(75)).toBe("1:15");
    expect(formatTime(600)).toBe("10:00");
  });

  it("words the rocks-left counter", () => {
    expect(rocksLeftText(10)).toBe("10 rocks left");
    expect(rocksLeftText(1)).toBe("1 rock left");
    expect(rocksLeftText(0)).toBe("0 rocks left");
    expect(rocksLeftText(-2)).toBe("2 flags too many");
    expect(rocksLeftText(-1)).toBe("1 flag too many");
  });

  it("announces flag changes only every tenth time", () => {
    expect(flagAnnouncementDue(0)).toBe(false);
    expect(flagAnnouncementDue(1)).toBe(false);
    expect(flagAnnouncementDue(9)).toBe(false);
    expect(flagAnnouncementDue(10)).toBe(true);
    expect(flagAnnouncementDue(11)).toBe(false);
    expect(flagAnnouncementDue(20)).toBe(true);
  });
});

describe("best times", () => {
  it("reads nothing from missing or damaged values", () => {
    expect(parseBest(null)).toEqual({});
    expect(parseBest("not json")).toEqual({});
    expect(parseBest("[1,2]")).toEqual({});
    expect(parseBest("null")).toEqual({});
    expect(parseBest("5")).toEqual({});
  });

  it("keeps only whole positive seconds for the known sizes", () => {
    expect(
      parseBest(
        JSON.stringify({
          small: 42,
          medium: -1,
          large: "fast",
          huge: 3,
        })
      )
    ).toEqual({ small: 42 });
    expect(parseBest(JSON.stringify({ medium: 12.5, large: 0 }))).toEqual({});
  });

  it("records a first time and a faster time, but not a slower one", () => {
    const first = recordBest({}, "small", 90);
    expect(first).toEqual({ best: { small: 90 }, improved: true });
    const faster = recordBest(first.best, "small", 60);
    expect(faster).toEqual({ best: { small: 60 }, improved: true });
    const slower = recordBest(faster.best, "small", 61);
    expect(slower).toEqual({ best: { small: 60 }, improved: false });
    expect(recordBest(faster.best, "small", 60).improved).toBe(false);
  });

  it("keeps the other sizes when recording one", () => {
    expect(recordBest({ small: 30 }, "large", 300).best).toEqual({
      small: 30,
      large: 300,
    });
  });

  it("round-trips through storage", () => {
    const storage = memoryStorage();
    saveBest(storage, { medium: 100 });
    expect(storage.data.get(BEST_STORAGE_KEY)).toBe('{"medium":100}');
    expect(readBest(storage)).toEqual({ medium: 100 });
  });

  it("never throws when storage is missing or blocked", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readBest(blocked)).toEqual({});
    expect(() => saveBest(blocked, { small: 1 })).not.toThrow();
    expect(readBest(undefined)).toEqual({});
    expect(() => saveBest(undefined, { small: 1 })).not.toThrow();
  });

  it("uses the documented storage key", () => {
    expect(BEST_STORAGE_KEY).toBe("timothybrits-digsite-best");
  });
});
