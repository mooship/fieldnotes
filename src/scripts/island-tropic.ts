import {
  CanvasTexture,
  Color,
  ConeGeometry,
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
  MeshPhongMaterial,
  PlaneGeometry,
  QuadraticBezierCurve3,
  RepeatWrapping,
  TubeGeometry,
  Vector3,
} from "three";
import { Lensflare, LensflareElement } from "three/addons/objects/Lensflare.js";
import { heightAt, ISLAND_DEPTH, type Point } from "../lib/island";
import { seaDepth } from "../lib/tropic";

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement("canvas");
  element.width = size;
  element.height = size;
  return [element, element.getContext("2d") as CanvasRenderingContext2D];
}

/**
A tiling normal map of small crossing swells. Every wave has whole-number
frequencies, so the edges meet when the texture repeats.
*/
function swellNormals(size = 128): CanvasTexture {
  const [element, context] = canvas(size);
  const image = context.createImageData(size, size);
  const waves = [
    [3, 1, 0],
    [1, 4, 1.3],
    [5, -2, 2.1],
    [-2, 3, 0.7],
    [7, 5, 4.2],
  ] as const;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let du = 0;
      let dv = 0;
      for (const [kx, ky, phase] of waves) {
        const slope =
          Math.cos(2 * Math.PI * ((kx * x + ky * y) / size) + phase) /
          Math.hypot(kx, ky);
        du += slope * kx;
        dv += slope * ky;
      }
      const nx = -du * 0.12;
      const ny = -dv * 0.12;
      const length = Math.hypot(nx, ny, 1);
      const at = (y * size + x) * 4;
      image.data[at] = ((nx / length) * 0.5 + 0.5) * 255;
      image.data[at + 1] = ((ny / length) * 0.5 + 0.5) * 255;
      image.data[at + 2] = ((1 / length) * 0.5 + 0.5) * 255;
      image.data[at + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new CanvasTexture(element);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(7, 5);
  return texture;
}

export interface WaterColours {
  shallow: Color;
  deep: Color;
  surf: Color;
  sun: Color;
}

/**
The sea as one plane, coloured per vertex from the height field: surf at the
shore, turquoise shallows, deep blue offshore. It starts calm and matte;
`glint(true)` turns on the swell normals and the sun's highlight for the
"2004" egg, and moving the swell's offset then makes the water shimmer.
*/
export function buildWater(colours: WaterColours): {
  mesh: Mesh;
  swell: CanvasTexture;
  glint(on: boolean): void;
} {
  const geometry = new PlaneGeometry(
    2.08,
    2 * ISLAND_DEPTH + 0.08,
    104,
    74
  ).rotateX(-Math.PI / 2);
  const position = geometry.getAttribute("position");
  const tint = new Float32Array(position.count * 3);
  const colour = colours.shallow.clone();
  for (let i = 0; i < position.count; i++) {
    const height = heightAt(position.getX(i), position.getZ(i));
    colour.copy(colours.shallow).lerp(colours.deep, seaDepth(height));
    const surf = Math.min(1, Math.max(0, 1 + height / 0.025));
    colour.lerp(colours.surf, surf * 0.6);
    colour.toArray(tint, i * 3);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(tint, 3));
  const swell = swellNormals();
  const material = new MeshPhongMaterial({
    vertexColors: true,
    normalMap: swell,
  });
  const matte = new Color(0, 0, 0);
  function glint(on: boolean): void {
    material.normalScale.setScalar(on ? 0.7 : 0);
    material.shininess = on ? 90 : 8;
    material.specular.copy(on ? colours.sun : matte);
  }
  glint(false);
  const mesh = new Mesh(geometry, material);
  mesh.position.y = 0.0015;
  mesh.receiveShadow = true;
  return { mesh, swell, glint };
}

const PALM_HEIGHT = 0.068;

/** Low-poly palms: a leaning trunk and six drooping fronds, turned and sized a little differently each. */
export function buildPalms(
  spots: readonly Point[],
  trunk: Material,
  frond: Material
): { palms: Group[]; dispose(): void } {
  const trunkGeometry = new TubeGeometry(
    new QuadraticBezierCurve3(
      new Vector3(0, 0, 0),
      new Vector3(0, PALM_HEIGHT * 0.55, 0),
      new Vector3(0.016, PALM_HEIGHT, 0)
    ),
    5,
    0.0032,
    5,
    false
  );
  const frondGeometry = new ConeGeometry(0.007, 0.05, 4, 1)
    .translate(0, 0.025, 0)
    .scale(1, 1, 0.3)
    .rotateZ(-1.95);
  const palms = spots.map((_, index) => {
    const palm = new Group();
    const stem = new Mesh(trunkGeometry, trunk);
    stem.castShadow = true;
    palm.add(stem);
    for (let i = 0; i < 6; i++) {
      const leaf = new Mesh(frondGeometry, frond);
      leaf.position.set(0.016, PALM_HEIGHT, 0);
      leaf.rotation.y = (i * Math.PI) / 3 + index;
      leaf.castShadow = true;
      palm.add(leaf);
    }
    palm.rotation.y = index * 2.4;
    palm.scale.setScalar(0.85 + ((index * 0.37) % 1) * 0.3);
    return palm;
  });
  return {
    palms,
    dispose() {
      trunkGeometry.dispose();
      frondGeometry.dispose();
    },
  };
}

function glow(stops: readonly [number, string][]): CanvasTexture {
  const size = 64;
  const [element, context] = canvas(size);
  const gradient = context.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  );
  for (const [at, colour] of stops) gradient.addColorStop(at, colour);
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  return new CanvasTexture(element);
}

/** Flare sizes in pixels on an 800px wide map; they scale with the map. */
const FLARE = [
  [150, 0],
  [26, 0.45],
  [48, 0.62],
  [22, 0.78],
  [80, 0.95],
] as const;

/**
A lens flare off the sun's glint on the water, drawn with gradients made here.
Set its size with `scale`, from the map's width and how loud the era is.
*/
export function buildFlare(
  sun: Color,
  tint: Color
): { flare: Lensflare; scale(factor: number): void } {
  const core = glow([
    [0, "rgba(255,255,255,1)"],
    [0.18, "rgba(255,255,255,0.55)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  const ring = glow([
    [0, "rgba(255,255,255,0)"],
    [0.62, "rgba(255,255,255,0.05)"],
    [0.78, "rgba(255,255,255,0.35)"],
    [0.9, "rgba(255,255,255,0.05)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  const disc = glow([
    [0, "rgba(255,255,255,0.35)"],
    [0.7, "rgba(255,255,255,0.2)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  const flare = new Lensflare();
  const elements = FLARE.map(([size, distance], index) => {
    const texture = index === 0 ? core : index === 4 ? ring : disc;
    const element = new LensflareElement(
      texture,
      size,
      distance,
      index % 2 === 0 ? sun : tint
    );
    flare.addElement(element);
    return element;
  });
  return {
    flare,
    scale(factor) {
      elements.forEach((element, index) => {
        element.size = (FLARE[index]?.[0] ?? 0) * factor;
      });
    },
  };
}
