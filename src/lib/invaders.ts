export const WIDTH = 15;
export const HEIGHT = 10;

export type GameInput = "left" | "right" | "fire" | "none";

export interface GameState {
  playerX: number;
  bullet: { x: number; y: number } | null;
  invaders: { x: number; y: number }[];
  direction: 1 | -1;
  score: number;
  tick: number;
  status: "playing" | "won" | "lost";
}

export function newGame(): GameState {
  const invaders = [];
  for (let y = 0; y < 3; y += 1) {
    for (let x = 2; x < WIDTH - 2; x += 2) {
      invaders.push({ x, y });
    }
  }
  return {
    playerX: Math.floor(WIDTH / 2),
    bullet: null,
    invaders,
    direction: 1,
    score: 0,
    tick: 0,
    status: "playing",
  };
}

/** One tick: the wave moves every fourth tick, the bullet every tick. */
export function step(state: GameState, input: GameInput): GameState {
  if (state.status !== "playing") {
    return state;
  }
  let { playerX, bullet, invaders, direction, score } = state;
  const tick = state.tick + 1;

  if (input === "left") {
    playerX = Math.max(0, playerX - 1);
  } else if (input === "right") {
    playerX = Math.min(WIDTH - 1, playerX + 1);
  }

  if (bullet) {
    bullet = { x: bullet.x, y: bullet.y - 1 };
  } else if (input === "fire") {
    bullet = { x: playerX, y: HEIGHT - 2 };
  }

  if (bullet) {
    const { x, y } = bullet;
    const hit = invaders.find((item) => item.x === x && item.y === y);
    if (hit) {
      invaders = invaders.filter((item) => item !== hit);
      score += 10;
      bullet = null;
    } else if (y < 0) {
      bullet = null;
    }
  }

  if (invaders.length === 0) {
    return { ...state, playerX, bullet, invaders, score, tick, status: "won" };
  }

  if (tick % 4 === 0) {
    const atWall = invaders.some((item) =>
      direction === 1 ? item.x >= WIDTH - 1 : item.x <= 0
    );
    if (atWall) {
      direction = direction === 1 ? -1 : 1;
      invaders = invaders.map((item) => ({ x: item.x, y: item.y + 1 }));
    } else {
      invaders = invaders.map((item) => ({ x: item.x + direction, y: item.y }));
    }
  }

  const lost = invaders.some((item) => item.y >= HEIGHT - 1);
  return {
    playerX,
    bullet,
    invaders,
    direction,
    score,
    tick,
    status: lost ? "lost" : "playing",
  };
}

/** The board as text rows: W invaders, ^ the player, | the bullet. */
export function renderGame(state: GameState): string[] {
  const rows = Array.from({ length: HEIGHT }, () => ".".repeat(WIDTH));
  const put = (x: number, y: number, char: string) => {
    rows[y] = rows[y].slice(0, x) + char + rows[y].slice(x + 1);
  };
  for (const item of state.invaders) {
    put(item.x, item.y, "W");
  }
  if (state.bullet) {
    put(state.bullet.x, state.bullet.y, "|");
  }
  put(state.playerX, HEIGHT - 1, "^");
  return rows;
}
