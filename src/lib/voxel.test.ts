import { describe, expect, it } from "vitest";
import { heightAt, ISLAND_DEPTH, LANDMARKS, LEVELS, terraceAt } from "./island";
import { voxelCubes, voxelSize } from "./voxel";

describe("voxelSize", () => {
  it("divides the island's width into equal cells", () => {
    expect(voxelSize(40)).toBe(0.05);
  });
});

describe("voxelCubes", () => {
  const columns = 40;
  const size = voxelSize(columns);
  const cubes = voxelCubes(columns);

  it("stacks cubes on land only, one per contour level below the cell", () => {
    expect(cubes.length).toBeGreaterThan(200);
    for (const cube of cubes) {
      expect(cube.level).toBeGreaterThanOrEqual(0);
      expect(cube.level).toBeLessThan(LEVELS.length);
      expect(cube.level).toBeLessThan(terraceAt(heightAt(cube.x, cube.z)));
    }
  });

  it("builds each column from the ground up, with no gaps", () => {
    const columnsByCell = new Map<string, number[]>();
    for (const cube of cubes) {
      const key = `${cube.x},${cube.z}`;
      columnsByCell.set(key, [...(columnsByCell.get(key) ?? []), cube.level]);
    }
    for (const [key, levels] of columnsByCell) {
      const [x, z] = key.split(",").map(Number) as [number, number];
      expect(levels).toEqual([...levels.keys()]);
      expect(levels.length).toBe(terraceAt(heightAt(x, z)));
    }
  });

  it("puts cells on the grid, inside the island's frame", () => {
    for (const cube of cubes) {
      expect(Math.abs(cube.x)).toBeLessThan(1);
      expect(Math.abs(cube.z)).toBeLessThan(ISLAND_DEPTH);
      expect(((cube.x + 1) / size) % 1).toBeCloseTo(0.5, 6);
    }
  });

  it("raises a column under every landmark", () => {
    for (const landmark of LANDMARKS) {
      const near = cubes.some(
        (cube) =>
          Math.abs(cube.x - landmark.x) <= size &&
          Math.abs(cube.z - landmark.y) <= size
      );
      expect(near, landmark.id).toBe(true);
    }
  });
});
