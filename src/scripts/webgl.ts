/** True when the browser can draw WebGL 2, which the 3D views need. */
export function webglAvailable(): boolean {
  try {
    return document.createElement("canvas").getContext("webgl2") !== null;
  } catch {
    return false;
  }
}
