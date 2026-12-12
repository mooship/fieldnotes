import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  WebGLRenderer,
} from "three";
import {
  advance,
  type Body,
  DEFAULTS,
  seededRandom,
  startingBodies,
  trace,
  type Vec3,
} from "../lib/three-body";

/** Points kept in each trail: about eight seconds of path at 60 frames a second. */
const TRAIL = 480;
const STEPS_PER_SECOND = 360;
/** A long first look for reduced motion, drawn at once instead of played. */
const STILL_STEPS = 6000;

function token(element: Element, name: string): Color {
  return new Color(getComputedStyle(element).getPropertyValue(name).trim());
}

interface Sun {
  readonly mesh: Group;
  readonly positions: Float32Array;
  readonly geometry: BufferGeometry;
}

/**
Draws three suns pulling on one another inside `stage`, each trailing its
recent path. Returns a function that stops the simulation and removes the
canvas. With reduced motion it draws one still picture of a long stretch of
the orbits instead of animating.
*/
export function watchSuns(stage: HTMLElement): () => void {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.className = "three-body-canvas";
  canvas.setAttribute("aria-hidden", "true");
  stage.prepend(canvas);

  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const paper = token(stage, "--paper");
  const core = token(stage, "--star-core");
  const rim = token(stage, "--star-rim");

  const scene = new Scene();
  scene.background = paper;
  const camera = new PerspectiveCamera(38, 1, 0.1, 50);
  camera.position.set(0, -4.6, 6.8);
  camera.lookAt(0, 0, 0);

  const system = new Group();
  scene.add(system);

  const sphere = new SphereGeometry(0.09, 24, 16);
  const halo = new SphereGeometry(0.16, 24, 16);
  const coreMaterial = new MeshBasicMaterial({ color: core });
  const haloMaterial = new MeshBasicMaterial({
    color: rim,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const trailMaterial = new LineBasicMaterial({ vertexColors: true });

  const fade = new Float32Array(TRAIL * 3);
  const shade = new Color();
  for (let i = 0; i < TRAIL; i++) {
    shade.copy(paper).lerp(core, i / (TRAIL - 1));
    fade.set([shade.r, shade.g, shade.b], i * 3);
  }

  const random = seededRandom(Math.floor(Math.random() * 2 ** 32));
  let bodies: readonly Body[] = startingBodies(random);

  const suns: Sun[] = bodies.map(() => {
    const positions = new Float32Array(TRAIL * 3);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    geometry.setAttribute("color", new BufferAttribute(fade, 3));
    const line = new Line(geometry, trailMaterial);
    line.frustumCulled = false;
    system.add(line);
    const mesh = new Group();
    mesh.add(new Mesh(halo, haloMaterial), new Mesh(sphere, coreMaterial));
    system.add(mesh);
    return { mesh, positions, geometry };
  });

  function place(): void {
    bodies.forEach((body, index) => {
      suns[index]?.mesh.position.set(...body.position);
    });
  }

  /** Lays a whole path into a trail at once, stretched over every point. */
  function lay(index: number, path: readonly Vec3[]): void {
    const sun = suns[index] as Sun;
    for (let i = 0; i < TRAIL; i++) {
      const point = path[
        Math.floor((i / (TRAIL - 1)) * (path.length - 1))
      ] as Vec3;
      sun.positions.set(point, i * 3);
    }
    sun.geometry.attributes.position.needsUpdate = true;
  }

  function extend(): void {
    bodies.forEach((body, index) => {
      const sun = suns[index] as Sun;
      sun.positions.copyWithin(0, 3);
      sun.positions.set(body.position, (TRAIL - 1) * 3);
      sun.geometry.attributes.position.needsUpdate = true;
    });
  }

  function resize(): void {
    const { width, height } = stage.getBoundingClientRect();
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  let frame = 0;
  let last = 0;
  let pending = 0;
  let onScreen = true;

  function tick(now: number): void {
    frame = 0;
    const elapsed = last ? Math.min(now - last, 100) : 16;
    last = now;
    pending += (elapsed / 1000) * STEPS_PER_SECOND;
    const steps = Math.floor(pending);
    pending -= steps;
    const result = advance(bodies, steps, DEFAULTS, random);
    bodies = result.bodies;
    if (result.reset) {
      bodies.forEach((body, index) => {
        lay(index, [body.position]);
      });
    } else {
      extend();
    }
    place();
    system.rotation.z += elapsed * 0.000_04;
    renderer.render(scene, camera);
    resume();
  }

  function resume(): void {
    if (frame === 0 && onScreen && !document.hidden) {
      frame = requestAnimationFrame(tick);
    }
  }

  function pause(): void {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  }

  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
    if (onScreen) resume();
    else pause();
  });
  const onVisibility = () => {
    if (document.hidden) pause();
    else resume();
  };

  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();
  stage.toggleAttribute("data-running", true);

  if (reduceMotion) {
    const paths = trace(bodies, STILL_STEPS, DEFAULTS);
    paths.forEach((path, index) => {
      lay(index, path);
    });
    bodies = bodies.map((body, index) => ({
      ...body,
      position: paths[index]?.at(-1) ?? body.position,
    }));
    place();
    renderer.render(scene, camera);
  } else {
    bodies.forEach((body, index) => {
      lay(index, [body.position]);
    });
    place();
    visibility.observe(stage);
    document.addEventListener("visibilitychange", onVisibility);
    resume();
  }

  return () => {
    pause();
    observer.disconnect();
    visibility.disconnect();
    document.removeEventListener("visibilitychange", onVisibility);
    for (const sun of suns) sun.geometry.dispose();
    for (const thing of [
      sphere,
      halo,
      coreMaterial,
      haloMaterial,
      trailMaterial,
    ]) {
      thing.dispose();
    }
    renderer.dispose();
    canvas.remove();
    stage.toggleAttribute("data-running", false);
  };
}
