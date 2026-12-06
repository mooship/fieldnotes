import { describe, expect, it } from "vitest";
import {
  type GameState,
  HEIGHT,
  newGame,
  renderGame,
  step,
  WIDTH,
} from "./invaders";

const empty = (): GameState => ({
  ...newGame(),
  invaders: [],
});

describe("invaders", () => {
  it("starts with a full wave, the player centred and playing", () => {
    const game = newGame();
    expect(game.invaders.length).toBeGreaterThan(0);
    expect(game.playerX).toBe(Math.floor(WIDTH / 2));
    expect(game.status).toBe("playing");
    expect(game.score).toBe(0);
  });

  it("moves the player and clamps at both walls", () => {
    let game = newGame();
    for (let i = 0; i < WIDTH * 2; i += 1) game = step(game, "left");
    expect(game.playerX).toBe(0);
    for (let i = 0; i < WIDTH * 2; i += 1) game = step(game, "right");
    expect(game.playerX).toBe(WIDTH - 1);
  });

  it("fires one bullet at a time and moves it up", () => {
    const game = step(newGame(), "fire");
    expect(game.bullet).not.toBeNull();
    const again = step(game, "fire");
    expect(again.bullet?.y).toBeLessThan(game.bullet?.y ?? 0);
  });

  it("scores a hit and removes the invader", () => {
    const base = empty();
    const game: GameState = {
      ...base,
      invaders: [
        { x: base.playerX, y: HEIGHT - 4 },
        { x: 0, y: 0 },
      ],
      bullet: { x: base.playerX, y: HEIGHT - 3 },
    };
    const next = step(game, "none");
    expect(next.score).toBe(10);
    expect(next.invaders).toEqual([{ x: 0, y: 0 }]);
    expect(next.bullet).toBeNull();
  });

  it("drops a bullet that leaves the top", () => {
    const base = empty();
    const next = step(
      { ...base, invaders: [{ x: 0, y: 3 }], bullet: { x: 5, y: 0 } },
      "none"
    );
    expect(next.bullet).toBeNull();
  });

  it("wins when the last invader is shot", () => {
    const base = empty();
    const next = step(
      {
        ...base,
        invaders: [{ x: base.playerX, y: 2 }],
        bullet: { x: base.playerX, y: 3 },
      },
      "none"
    );
    expect(next.status).toBe("won");
  });

  it("moves the wave sideways, then down at a wall, and loses on reaching the player", () => {
    let game: GameState = {
      ...empty(),
      invaders: [{ x: WIDTH - 1, y: 1 }],
      direction: 1,
    };
    for (let i = 0; i < 8; i += 1) game = step(game, "none");
    expect(game.invaders[0].y).toBeGreaterThan(1);
    expect(game.direction).toBe(-1);

    let doomed: GameState = {
      ...empty(),
      invaders: [{ x: WIDTH - 1, y: HEIGHT - 2 }],
      direction: 1,
    };
    for (let i = 0; i < 8; i += 1) doomed = step(doomed, "none");
    expect(doomed.status).toBe("lost");
  });

  it("bounces off the left wall too", () => {
    const game = step(
      { ...empty(), invaders: [{ x: 0, y: 1 }], direction: -1, tick: 3 },
      "none"
    );
    expect(game.direction).toBe(1);
    expect(game.invaders[0]).toEqual({ x: 0, y: 2 });
  });

  it("moves sideways without dropping away from a wall", () => {
    const game = step(
      { ...empty(), invaders: [{ x: 3, y: 1 }], direction: 1, tick: 3 },
      "none"
    );
    expect(game.invaders[0]).toEqual({ x: 4, y: 1 });
  });

  it("ignores input once the game is over", () => {
    const over: GameState = { ...newGame(), status: "lost" };
    expect(step(over, "left")).toBe(over);
  });

  it("renders without a bullet", () => {
    expect(renderGame(newGame()).join("")).not.toContain("|");
  });

  it("renders a grid of HEIGHT rows of WIDTH characters", () => {
    const rows = renderGame(step(newGame(), "fire"));
    expect(rows).toHaveLength(HEIGHT);
    expect(rows.every((row) => row.length === WIDTH)).toBe(true);
    expect(rows.join("")).toContain("^");
    expect(rows.join("")).toContain("W");
    expect(rows.join("")).toContain("|");
  });
});
