import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineLoop,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Scene,
  Shape,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  heightAt,
  ISLAND_DEPTH,
  LANDMARKS,
  type LandmarkIcon,
  LEVELS,
  type Point,
  terraceAt,
  traceContours,
} from "../lib/island";
import {
  glintPoint,
  palmSpots,
  sunFor,
  TROPIC_LAYERS,
  type Vec3,
} from "../lib/tropic";
import { buildFlare, buildPalms, buildWater } from "./island-tropic";

/** Thickness of one laser-cut layer, in island units. */
const LAYER = 0.045;
const RAISE_MS = 1100;
/** With a mouse, the model turns by itself this long after it rises, then rests until dragged. */
const AUTO_ROTATE_MS = 15000;
const CAMERA_START: Vec3 = [0.2, 1.55, 2.05];
/** The low sun sits where, from the starting view, it glints off the open water at the back left. */
const BACKLIGHT = sunFor(CAMERA_START, [-0.5, -0.35]);
const PALMS = 7;

/** Reads a colour token off the page, so the model follows the scheme. */
function token(element: Element, name: string): Color {
  return new Color(getComputedStyle(element).getPropertyValue(name).trim());
}

/**
A ring as a smooth shape: the same midpoint curves as the flat map. The shape
lives in x and y, then the layer is turned so y becomes depth (z).
*/
function ringShape(ring: readonly Point[]): Shape {
  const shape = new Shape();
  const at = (i: number) => ring[i % ring.length] as Point;
  const mid = (a: Point, b: Point): Point => [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
  ];
  const start = mid(at(0), at(1));
  shape.moveTo(start[0], start[1]);
  for (let i = 1; i <= ring.length; i++) {
    const control = at(i);
    const end = mid(at(i), at(i + 1));
    shape.quadraticCurveTo(control[0], control[1], end[0], end[1]);
  }
  return shape;
}

function ringLine(
  ring: readonly Point[],
  y: number,
  material: LineBasicMaterial
): LineLoop {
  const points = ringShape(ring)
    .getSpacedPoints(Math.max(24, ring.length * 2))
    .map((p) => new Vector3(p.x, y, p.y));
  return new LineLoop(new BufferGeometry().setFromPoints(points), material);
}

/** A small building for each landmark, in the paper colour like a card model. */
function building(
  icon: LandmarkIcon,
  paper: MeshStandardMaterial,
  pin: MeshStandardMaterial,
  gem: MeshStandardMaterial
): Group {
  const group = new Group();
  const add = (
    geometry: BufferGeometry,
    x = 0,
    y = 0,
    z = 0,
    material = paper
  ) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const s = 0.012;
  switch (icon) {
    case "lighthouse":
      add(new CylinderGeometry(s * 1.2, s * 1.8, s * 7, 10), 0, s * 3.5);
      add(
        new CylinderGeometry(s * 1.3, s * 1.3, s * 1.4, 10),
        0,
        s * 7.5,
        0,
        pin
      );
      add(new ConeGeometry(s * 1.6, s * 1.6, 10), 0, s * 9);
      break;
    case "library":
      add(new BoxGeometry(s * 7, s * 3, s * 4), 0, s * 1.5);
      add(
        new ConeGeometry(s * 4.6, s * 1.8, 4, 1)
          .rotateY(Math.PI / 4)
          .scale(1, 1, 0.6),
        0,
        s * 3.9
      );
      break;
    case "workshop":
      add(new BoxGeometry(s * 6, s * 3, s * 4), 0, s * 1.5);
      add(new CylinderGeometry(s * 0.6, s * 0.6, s * 2.4, 6), s * 2, s * 4);
      break;
    case "observatory":
      add(new CylinderGeometry(s * 2.6, s * 2.6, s * 2.6, 16), 0, s * 1.3);
      add(
        new SphereGeometry(s * 2.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        0,
        s * 2.6
      );
      break;
    case "camp":
      add(new ConeGeometry(s * 2.8, s * 3.6, 4), 0, s * 1.8);
      add(new CylinderGeometry(s * 0.2, s * 0.2, s * 6, 4), s * 3.4, s * 3);
      add(new BoxGeometry(s * 1.8, s * 1.1, s * 0.2), s * 4.3, s * 5.4, 0, pin);
      break;
    case "ruins":
      add(new CylinderGeometry(s * 0.8, s * 0.8, s * 5, 8), -s * 2.4, s * 2.5);
      add(new CylinderGeometry(s * 0.8, s * 0.8, s * 2.4, 8), 0, s * 1.2);
      add(new CylinderGeometry(s * 0.8, s * 0.8, s * 6, 8), s * 2.4, s * 3);
      add(new BoxGeometry(s * 4, s * 0.8, s * 1.6), -s * 1.6, s * 5.4);
      break;
    case "house": {
      add(new BoxGeometry(s * 4.4, s * 3, s * 3.6), 0, s * 1.5);
      add(new ConeGeometry(s * 3.4, s * 2, 4).rotateY(Math.PI / 4), 0, s * 4);
      const plumbob = new Group();
      plumbob.name = "plumbob";
      plumbob.position.y = s * 6.4;
      plumbob.add(
        add(new ConeGeometry(s * 0.9, s * 1.6, 4), 0, s * 0.8, 0, gem),
        add(
          new ConeGeometry(s * 0.9, s * 1.6, 4).rotateX(Math.PI),
          0,
          -s * 0.8,
          0,
          gem
        )
      );
      group.add(plumbob);
      break;
    }
    case "keep":
      add(new BoxGeometry(s * 4, s * 6, s * 4), 0, s * 3);
      for (const [x, z] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        add(
          new BoxGeometry(s * 1.1, s * 1.2, s * 1.1),
          x * s * 1.45,
          s * 6.6,
          z * s * 1.45
        );
      }
      break;
    case "greenhouse":
      add(
        new CylinderGeometry(
          s * 2.4,
          s * 2.4,
          s * 6,
          12,
          1,
          false,
          0,
          Math.PI
        ).rotateZ(Math.PI / 2),
        0,
        0
      );
      break;
  }
  return group;
}

/**
Raises the island in 3D inside the map's frame: one laser-cut layer per
contour level, like a survey model on a desk. Returns a function that puts the
flat map back. The labels over the map follow their landmarks around.

Frames are drawn only while something moves: the rise, the turn for its first
AUTO_ROTATE_MS, a drag and its easing out. Off screen nothing is drawn at all.
*/
export function raiseIsland(stage: HTMLElement): () => void {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.className = "island-canvas";
  canvas.setAttribute("aria-hidden", "true");
  stage.prepend(canvas);

  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  scene.background = token(stage, "--paper");
  const camera = new PerspectiveCamera(30, 1, 0.05, 20);
  camera.position.set(...CAMERA_START);

  scene.add(new HemisphereLight(0xffffff, token(stage, "--land-7"), 1.1));
  scene.add(new AmbientLight(0xffffff, 0.35));
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.set(-1.4, 2.2, 0.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -1.3;
  sun.shadow.camera.right = 1.3;
  sun.shadow.camera.top = 1.3;
  sun.shadow.camera.bottom = -1.3;
  sun.shadow.bias = -0.0008;
  scene.add(sun);
  // The "2004" egg's low, warm sun behind the island: no shadows, just the glint on the water and a rim on the hills.
  const sunColour = token(stage, "--tropic-sun");
  const backlight = new DirectionalLight(sunColour, 2.4);
  backlight.visible = false;
  backlight.position.set(BACKLIGHT[0] * 3, BACKLIGHT[1] * 3, BACKLIGHT[2] * 3);
  scene.add(backlight);

  const model = new Group();
  scene.add(model);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(thing: T) => {
    disposables.push(thing);
    return thing;
  };

  const board = new Mesh(
    track(new BoxGeometry(2.08, 0.04, 2 * ISLAND_DEPTH + 0.08)),
    track(
      new MeshStandardMaterial({
        color: token(stage, "--tropic-deep"),
        roughness: 0.9,
      })
    )
  );
  board.position.y = -0.02;
  board.receiveShadow = true;
  model.add(board);

  const water = buildWater({
    shallow: token(stage, "--tropic-shallow"),
    deep: token(stage, "--tropic-deep"),
    surf: token(stage, "--tropic-surf"),
    sun: sunColour,
  });
  track(water.swell);
  track(water.mesh.material as { dispose(): void });
  model.add(water.mesh);

  const contourInk = track(
    new LineBasicMaterial({ color: token(stage, "--contour-ink") })
  );
  const layers: Group[] = [];
  LEVELS.forEach((level, index) => {
    const layer = new Group();
    const material = track(
      new MeshStandardMaterial({
        color: token(stage, TROPIC_LAYERS[index] ?? "--land-1"),
        roughness: 0.95,
        flatShading: true,
      })
    );
    for (const ring of traceContours(level, 90)) {
      const geometry = track(
        new ExtrudeGeometry(ringShape(ring), {
          depth: LAYER,
          bevelEnabled: false,
          curveSegments: 3,
        })
      );
      geometry.rotateX(Math.PI / 2);
      geometry.translate(0, LAYER, 0);
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      layer.add(mesh);
      layer.add(ringLine(ring, LAYER + 0.0005, contourInk));
    }
    layer.position.y = index * LAYER;
    layers.push(layer);
    model.add(layer);
  });

  const paper = track(
    new MeshStandardMaterial({
      color: token(stage, "--paper"),
      roughness: 0.8,
      flatShading: true,
    })
  );
  const pin = track(
    new MeshStandardMaterial({ color: token(stage, "--pin"), roughness: 0.6 })
  );
  const gem = track(
    new MeshStandardMaterial({
      color: token(stage, "--plumbob"),
      roughness: 0.4,
    })
  );
  const anchors = new Map<string, Vector3>();
  const buildings = new Map<string, Object3D>();
  for (const landmark of LANDMARKS) {
    const top = terraceAt(heightAt(landmark.x, landmark.y)) * LAYER;
    const house = building(landmark.icon, paper, pin, gem);
    house.position.set(landmark.x, top, landmark.y);
    buildings.set(landmark.id, house);
    model.add(house);
    anchors.set(landmark.id, new Vector3(landmark.x, top, landmark.y));
  }

  const near = LANDMARKS.filter(
    (landmark) => landmark.id === "harbour" || landmark.id === "greenhouse"
  ).map((landmark): Point => [landmark.x, landmark.y]);
  const trunk = track(
    new MeshStandardMaterial({
      color: token(stage, "--tropic-trunk"),
      roughness: 0.9,
      flatShading: true,
    })
  );
  const frond = track(
    new MeshStandardMaterial({
      color: token(stage, "--tropic-canopy"),
      roughness: 0.8,
      flatShading: true,
    })
  );
  const spots = palmSpots(near, PALMS);
  const grove = track(buildPalms(spots, trunk, frond));
  spots.forEach(([x, z], index) => {
    const palm = grove.palms[index];
    if (!palm) return;
    const top = terraceAt(heightAt(x, z)) * LAYER;
    palm.position.set(x, top, z);
    buildings.set(`palm-${index}`, palm);
    anchors.set(`palm-${index}`, new Vector3(x, top, z));
    model.add(palm);
  });

  const lens = buildFlare(sunColour, token(stage, "--tropic-shallow"));
  const flare = lens.flare;
  flare.visible = false;
  scene.add(flare);
  const eye = new Vector3();

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.08, 0.05);
  controls.enableDamping = !reduceMotion;
  controls.enablePan = false;
  controls.minDistance = 1.2;
  controls.maxDistance = 3.4;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = 1.2;
  controls.autoRotate = !reduceMotion;
  controls.autoRotateSpeed = 0.35;
  controls.addEventListener("start", () => {
    controls.autoRotate = false;
  });
  controls.addEventListener("change", () => wake());
  // On a phone the model would trap the finger that scrolls the page, so it turns by itself instead.
  if (matchMedia("(pointer: coarse)").matches) {
    controls.enabled = false;
    canvas.style.touchAction = "pan-y";
  }

  /*
  Each label is pinned to the stage's top left corner and moved with a
  transform, which the browser can do without laying the page out again.
  */
  const labels = [...stage.querySelectorAll<HTMLElement>(".island-labels li")];
  const original = labels.map((li) => [
    li.style.getPropertyValue("--left"),
    li.style.getPropertyValue("--top"),
  ]);
  const placed = new Map<HTMLElement, string>();
  for (const li of labels) {
    li.style.setProperty("--left", "0px");
    li.style.setProperty("--top", "0px");
  }
  const projected = new Vector3();
  const plumbob = buildings.get("house")?.getObjectByName("plumbob");

  let width = stage.clientWidth;
  let height = stage.clientHeight;
  interface Composer {
    render(): void;
    setSize(width: number, height: number): void;
    dispose(): void;
  }
  /** Set while the 2004 look is on: the bloom renders the frame instead of the renderer. */
  let composer: Composer | undefined;
  let eraComposer: Composer | undefined;
  let loud = false;
  function resize(): void {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    lens.scale((width / 800) * (loud ? 1.7 : 1));
    composer?.setSize(width, height);
  }
  const observer = new ResizeObserver(([entry]) => {
    if (!entry) return;
    width = entry.contentRect.width;
    height = entry.contentRect.height;
    resize();
    wake();
  });
  observer.observe(stage);
  resize();

  const started = performance.now();
  let frame = 0;
  let onScreen = true;
  let gone = false;
  function wake(): void {
    if (frame === 0 && onScreen && !gone) frame = requestAnimationFrame(render);
  }
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
    wake();
  });
  visibility.observe(stage);

  function render(now: number): void {
    frame = 0;
    // On a phone, where it can't be dragged, the model keeps turning while it is on screen.
    if (
      controls.enabled &&
      controls.autoRotate &&
      now - started > AUTO_ROTATE_MS
    )
      controls.autoRotate = false;
    const t = reduceMotion ? 1 : Math.min(1, (now - started) / RAISE_MS);
    const eased = 1 - (1 - t) ** 3;
    layers.forEach((layer, index) => {
      layer.position.y = index * LAYER * eased;
    });
    for (const [id, house] of buildings) {
      const anchor = anchors.get(id) as Vector3;
      house.position.y = anchor.y * eased;
    }
    if (plumbob && !reduceMotion) plumbob.rotation.y = now * 0.0012;
    if (loud && !reduceMotion) water.swell.offset.set(now * 2e-5, now * 1.3e-5);
    const moved = controls.update();
    eye.copy(camera.position);
    const glint = glintPoint([eye.x, eye.y, eye.z], BACKLIGHT);
    flare.visible =
      loud &&
      glint !== null &&
      Math.abs(glint[0]) < 1.02 &&
      Math.abs(glint[1]) < ISLAND_DEPTH + 0.02 &&
      heightAt(glint[0], glint[1]) < -0.02;
    if (glint) flare.position.set(glint[0], 0.005, glint[1]);
    if (composer) composer.render();
    else renderer.render(scene, camera);

    for (const li of labels) {
      const anchor = anchors.get(li.dataset.place ?? "");
      if (!anchor) continue;
      projected.set(anchor.x, anchor.y * eased, anchor.z).project(camera);
      const x = (((projected.x + 1) / 2) * width).toFixed(1);
      const y = (((1 - projected.y) / 2) * height).toFixed(1);
      const transform = `translate(${x}px, ${y}px)`;
      if (placed.get(li) === transform) continue;
      placed.set(li, transform);
      li.style.transform = transform;
    }
    // In the "2004" look the water keeps shimmering while the model is on screen, unless motion is reduced.
    if (t < 1 || controls.autoRotate || moved || (loud && !reduceMotion))
      wake();
  }
  // Typing "voxel" (src/scripts/egg.ts) swaps the layers for stacked cubes and back.
  let voxels: Promise<{ mesh: Object3D; dispose(): void }> | undefined;
  async function loadVoxels() {
    const { buildVoxels } = await import("./island-voxel");
    const built = buildVoxels(
      TROPIC_LAYERS.map((name) => token(stage, name)),
      LAYER
    );
    if (gone) built.dispose();
    else model.add(built.mesh);
    return built;
  }
  function toggleVoxels(): void {
    if (stage.dataset.view === "voxel") delete stage.dataset.view;
    else stage.dataset.view = "voxel";
    voxels ??= loadVoxels();
    void voxels.then(({ mesh }) => {
      const on = stage.dataset.view === "voxel";
      mesh.visible = on;
      for (const layer of layers) layer.visible = !on;
      wake();
    });
  }
  stage.addEventListener("island-voxel", toggleVoxels);

  /*
  The island is calm and matte by default. Typing "2004" turns on the look of a
  game from that year: a low sun glinting off shimmering water, a lens flare and
  bloom on everything bright. The bloom loads only then.
  */
  let era: Promise<void> | undefined;
  async function loadEra(): Promise<void> {
    const [
      { EffectComposer },
      { RenderPass },
      { UnrealBloomPass },
      { OutputPass },
    ] = await Promise.all([
      import("three/addons/postprocessing/EffectComposer.js"),
      import("three/addons/postprocessing/RenderPass.js"),
      import("three/addons/postprocessing/UnrealBloomPass.js"),
      import("three/addons/postprocessing/OutputPass.js"),
    ]);
    if (gone) return;
    const built = new EffectComposer(renderer);
    built.setPixelRatio(renderer.getPixelRatio());
    built.addPass(new RenderPass(scene, camera));
    built.addPass(
      new UnrealBloomPass(new Vector2(width, height), 0.8, 0.5, 0.78)
    );
    built.addPass(new OutputPass());
    built.setSize(width, height);
    composer = loud ? built : undefined;
    eraComposer = built;
  }
  function toggleEra(): void {
    loud = stage.dataset.era !== "2004";
    if (loud) stage.dataset.era = "2004";
    else delete stage.dataset.era;
    backlight.visible = loud;
    water.glint(loud);
    resize();
    era ??= loadEra();
    void era.then(() => {
      composer = loud ? eraComposer : undefined;
      wake();
    });
    wake();
  }
  stage.addEventListener("island-2004", toggleEra);

  stage.toggleAttribute("data-raised", true);
  wake();

  return () => {
    gone = true;
    stage.removeEventListener("island-voxel", toggleVoxels);
    stage.removeEventListener("island-2004", toggleEra);
    void voxels?.then((built) => built.dispose());
    void era?.then(() => eraComposer?.dispose());
    flare.dispose();
    delete stage.dataset.view;
    delete stage.dataset.era;
    cancelAnimationFrame(frame);
    observer.disconnect();
    visibility.disconnect();
    controls.dispose();
    scene.traverse((object) => {
      if (object instanceof LineLoop || object instanceof Mesh)
        object.geometry.dispose();
    });
    for (const thing of disposables) thing.dispose();
    renderer.dispose();
    canvas.remove();
    stage.toggleAttribute("data-raised", false);
    labels.forEach((li, index) => {
      li.style.removeProperty("transform");
      li.style.setProperty("--left", original[index]?.[0] ?? "");
      li.style.setProperty("--top", original[index]?.[1] ?? "");
    });
  };
}
