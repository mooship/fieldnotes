/**
Three suns under Newton's gravity, for the observatory on the shelf page. Units
are chosen so the gravitational constant is 1. Every function is pure: it
returns new bodies and leaves the ones it was given alone.
*/

export type Vec3 = readonly [number, number, number];

export interface Body {
  readonly mass: number;
  readonly position: Vec3;
  readonly velocity: Vec3;
}

export interface Options {
  /** Time step of one integration step. */
  readonly dt: number;
  /** Gravitational softening length, so a close pass can't fling a sun to infinity in one step. */
  readonly softening: number;
  /** How far a sun may stray from the centre of mass before the system starts again. */
  readonly limit: number;
}

export const DEFAULTS: Options = { dt: 0.002, softening: 0.05, limit: 4 };

const add = (a: Vec3, b: Vec3, scale = 1): Vec3 => [
  a[0] + b[0] * scale,
  a[1] + b[1] * scale,
  a[2] + b[2] * scale,
];

const length = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);

/** The acceleration of every body from the pull of all the others. */
export function accelerations(
  bodies: readonly Body[],
  softening: number
): Vec3[] {
  const result: [number, number, number][] = bodies.map(() => [0, 0, 0]);
  const soft = softening * softening;
  bodies.forEach((a, i) => {
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j] as Body;
      const dx = b.position[0] - a.position[0];
      const dy = b.position[1] - a.position[1];
      const dz = b.position[2] - a.position[2];
      const r2 = dx * dx + dy * dy + dz * dz + soft;
      const inv = 1 / (r2 * Math.sqrt(r2));
      const onA = result[i] as [number, number, number];
      const onB = result[j] as [number, number, number];
      onA[0] += dx * inv * b.mass;
      onA[1] += dy * inv * b.mass;
      onA[2] += dz * inv * b.mass;
      onB[0] -= dx * inv * a.mass;
      onB[1] -= dy * inv * a.mass;
      onB[2] -= dz * inv * a.mass;
    }
  });
  return result;
}

/**
One velocity Verlet step: half a kick, a drift, then the other half kick with
the new pull. It is symplectic, so the energy wobbles but does not drift away
the way it does with a plain Euler step.
*/
export function step(
  bodies: readonly Body[],
  dt: number,
  softening: number
): Body[] {
  const before = accelerations(bodies, softening);
  const drifted = bodies.map((body, i) => {
    const half = add(body.velocity, before[i] as Vec3, dt / 2);
    return { ...body, velocity: half, position: add(body.position, half, dt) };
  });
  const after = accelerations(drifted, softening);
  return drifted.map((body, i) => ({
    ...body,
    velocity: add(body.velocity, after[i] as Vec3, dt / 2),
  }));
}

const kinetic = (bodies: readonly Body[]) =>
  bodies.reduce(
    (sum, body) => sum + 0.5 * body.mass * length(body.velocity) ** 2,
    0
  );

/** Total energy, motion plus the softened pull between every pair. */
export function energy(bodies: readonly Body[], softening: number): number {
  let total = kinetic(bodies);
  bodies.forEach((a, i) => {
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j] as Body;
      const r = Math.hypot(
        b.position[0] - a.position[0],
        b.position[1] - a.position[1],
        b.position[2] - a.position[2],
        softening
      );
      total -= (a.mass * b.mass) / r;
    }
  });
  return total;
}

export function centreOfMass(bodies: readonly Body[]): {
  position: Vec3;
  velocity: Vec3;
} {
  let mass = 0;
  let position: Vec3 = [0, 0, 0];
  let velocity: Vec3 = [0, 0, 0];
  for (const body of bodies) {
    mass += body.mass;
    position = add(position, body.position, body.mass);
    velocity = add(velocity, body.velocity, body.mass);
  }
  return {
    position: [position[0] / mass, position[1] / mass, position[2] / mass],
    velocity: [velocity[0] / mass, velocity[1] / mass, velocity[2] / mass],
  };
}

/** The same bodies seen from their centre of mass, which then sits still at the origin. */
export function recentre(bodies: readonly Body[]): Body[] {
  const centre = centreOfMass(bodies);
  return bodies.map((body) => ({
    ...body,
    position: add(body.position, centre.position, -1),
    velocity: add(body.velocity, centre.velocity, -1),
  }));
}

/** True once any body is farther than `limit` from the centre of mass. */
export function escaped(bodies: readonly Body[], limit: number): boolean {
  const { position } = centreOfMass(bodies);
  return bodies.some(
    (body) => length(add(body.position, position, -1)) > limit
  );
}

/** Mulberry32: a small seeded generator, so a start can be repeated in a test. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/**
Three equal suns scattered round the origin with a little depth. Their speeds
are scaled so the motion carries 40% of the pull's energy, which leaves the
system bound: it wanders chaotically instead of flying apart at once.
*/
export function startingBodies(random: () => number): Body[] {
  const spread = (scale: number) => (random() * 2 - 1) * scale;
  const scattered = [0, 1, 2].map((i) => {
    const angle = (i / 3) * Math.PI * 2 + spread(0.6);
    const radius = 0.7 + random() * 0.5;
    return {
      mass: 1,
      position: [
        Math.cos(angle) * radius,
        Math.sin(angle) * radius,
        spread(0.15),
      ] as Vec3,
      velocity: [spread(1), spread(1), spread(0.2)] as Vec3,
    };
  });
  const centred = recentre(scattered);
  const motion = kinetic(centred);
  const pull = energy(centred, 0) - motion;
  const scale = Math.sqrt((0.4 * -pull) / motion);
  return centred.map((body) => ({
    ...body,
    velocity: add([0, 0, 0], body.velocity, scale),
  }));
}

/**
Takes `steps` steps. When a sun has been flung too far to watch, it starts
again from new suns drawn with `random` and says so, so the drawing can clear
its trails.
*/
export function advance(
  bodies: readonly Body[],
  steps: number,
  options: Options,
  random: () => number
): { bodies: readonly Body[]; reset: boolean } {
  let current = bodies;
  for (let i = 0; i < steps; i++) {
    current = step(current, options.dt, options.softening);
    if (escaped(current, options.limit)) {
      return { bodies: startingBodies(random), reset: true };
    }
  }
  return { bodies: current, reset: false };
}

/** Every position of every body over `steps` steps, the start included, stopping early if one escapes. */
export function trace(
  bodies: readonly Body[],
  steps: number,
  options: Options
): Vec3[][] {
  const paths = bodies.map((body) => [body.position]);
  let current = bodies;
  for (let i = 0; i < steps; i++) {
    current = step(current, options.dt, options.softening);
    if (escaped(current, options.limit)) break;
    current.forEach((body, index) => {
      (paths[index] as Vec3[]).push(body.position);
    });
  }
  return paths;
}
