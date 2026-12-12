import { heightAt, ISLAND_DEPTH, terraceAt } from "./island";

/**
The island as chunky blocks, after the voxel-engine flight games of the early
2000s: the same height field as the contour map, sampled on a coarse grid and
stacked one cube per contour level, so every cube sits in a height band.
*/

export interface VoxelCube {
  /** Centre of the cell, in island units. */
  x: number;
  z: number;
  /** Which band the cube is in, from 0 at the coast. */
  level: number;
}

/** The width of one cell when the island is `columns` cells across. */
export function voxelSize(columns: number): number {
  return 2 / columns;
}

/** Every cube on a grid `columns` cells across, from the ground up in each cell. */
export function voxelCubes(columns: number): VoxelCube[] {
  const size = voxelSize(columns);
  const rows = Math.round((2 * ISLAND_DEPTH) / size);
  const cubes: VoxelCube[] = [];
  for (let j = 0; j < rows; j++) {
    const z = -ISLAND_DEPTH + (j + 0.5) * size;
    for (let i = 0; i < columns; i++) {
      const x = -1 + (i + 0.5) * size;
      const layers = terraceAt(heightAt(x, z));
      for (let level = 0; level < layers; level++) cubes.push({ x, z, level });
    }
  }
  return cubes;
}
