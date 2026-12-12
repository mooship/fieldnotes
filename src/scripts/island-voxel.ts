import {
  BoxGeometry,
  type Color,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
} from "three";
import { voxelCubes, voxelSize } from "../lib/voxel";

/** Cells across the island: coarse enough that the blocks read as blocks. */
const COLUMNS = 44;

/**
The island as stacked cubes, one per contour level, each coloured like the
band it sits in. `layer` is the height of one cube, the same as one laser-cut
layer of the model, so the buildings stand on top of their columns.
*/
export function buildVoxels(
  colours: readonly Color[],
  layer: number
): { mesh: InstancedMesh; dispose(): void } {
  const size = voxelSize(COLUMNS);
  const cubes = voxelCubes(COLUMNS);
  const geometry = new BoxGeometry(size, layer, size);
  const material = new MeshStandardMaterial({
    roughness: 0.95,
    flatShading: true,
  });
  const mesh = new InstancedMesh(geometry, material, cubes.length);
  const place = new Matrix4();
  cubes.forEach((cube, index) => {
    place.makeTranslation(cube.x, (cube.level + 0.5) * layer, cube.z);
    mesh.setMatrixAt(index, place);
    mesh.setColorAt(index, colours[cube.level] as Color);
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return {
    mesh,
    dispose() {
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
