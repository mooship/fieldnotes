/**
The star map behind the Konami code, after the galaxy map in Knights of the
Old Republic: every landmark on the island becomes a planet, and picking one
goes to its page. The layout is worked out here so it can be tested; the
drawing is in `src/scripts/star-map.ts`.
*/

export interface Planet {
  href: string;
  label: string;
  /** Distance from the star, in scene units. */
  orbit: number;
  /** Where on its orbit it starts, in radians. */
  angle: number;
  /** Radius, in scene units. */
  size: number;
  /** Radians per second. */
  speed: number;
}

const FIRST_ORBIT = 0.95;
const ORBIT_GAP = 0.38;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** One planet per landmark, each on its own orbit and spread round the star. */
export function planetLayout(
  landmarks: readonly { href: string; label: string }[]
): Planet[] {
  return landmarks.map(({ href, label }, index) => {
    const orbit = FIRST_ORBIT + index * ORBIT_GAP;
    return {
      href,
      label,
      orbit,
      angle: index * GOLDEN_ANGLE,
      size: 0.09 + (index % 3) * 0.025,
      speed: 0.18 / orbit ** 1.5,
    };
  });
}

/** Where a planet is after `seconds`, as x and z on the plane of the orbits. */
export function planetAt(planet: Planet, seconds: number): [number, number] {
  const angle = planet.angle + planet.speed * seconds;
  return [Math.cos(angle) * planet.orbit, Math.sin(angle) * planet.orbit];
}

/** Background stars on a shell well behind the planets, the same on every visit. */
export function starField(count: number): [number, number, number][] {
  const stars: [number, number, number][] = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count;
    const ring = Math.sqrt(1 - y * y);
    const theta = i * GOLDEN_ANGLE;
    const distance = 20 + ((i * 7919) % 101) / 10;
    stars.push([
      Math.cos(theta) * ring * distance,
      y * distance,
      Math.sin(theta) * ring * distance,
    ]);
  }
  return stars;
}
