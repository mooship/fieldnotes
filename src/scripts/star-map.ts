import {
  AmbientLight,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineLoop,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { LANDMARKS } from "../lib/island";
import {
  type Planet,
  planetAt,
  planetLayout,
  starField,
} from "../lib/star-map";
import css from "../styles/star-map.css?inline";
import { adoptStyles } from "./adopt-styles";

adoptStyles(css);

function token(element: Element, name: string): Color {
  return new Color(getComputedStyle(element).getPropertyValue(name).trim());
}

/** The dialog's markup: a title, a Close button, the sky and a list of links to the same pages. */
function buildDialog(planets: readonly Planet[]): HTMLDialogElement {
  const dialog = document.createElement("dialog");
  dialog.className = "star-map no-print";
  dialog.setAttribute("aria-labelledby", "star-map-title");

  const head = document.createElement("div");
  head.className = "star-map-head";
  const title = document.createElement("h2");
  title.id = "star-map-title";
  title.className = "meta-label";
  title.textContent = "Star map";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "app-button";
  close.textContent = "Close";
  close.autofocus = true;
  close.addEventListener("click", () => dialog.close());
  head.append(title, close);

  const sky = document.createElement("div");
  sky.className = "star-map-sky";
  const names = document.createElement("ul");
  names.className = "star-map-names";
  names.setAttribute("aria-hidden", "true");
  for (const planet of planets) {
    const name = document.createElement("li");
    name.textContent = planet.label;
    names.append(name);
  }
  sky.append(names);

  const nav = document.createElement("nav");
  nav.setAttribute("aria-label", "Planets");
  const list = document.createElement("ul");
  list.className = "star-map-links";
  for (const planet of planets) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = planet.href;
    link.textContent = planet.label;
    item.append(link);
    list.append(item);
  }
  nav.append(list);

  dialog.append(head, sky, nav);
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    const inside =
      event.clientX >= box.left &&
      event.clientX <= box.right &&
      event.clientY >= box.top &&
      event.clientY <= box.bottom;
    if (!inside) dialog.close();
  });
  return dialog;
}

/**
Draws the planets in the sky and returns a function that stops and frees it.
Picking a planet goes to its page. Throws when WebGL is not available.
*/
function drawSky(
  sky: HTMLElement,
  planets: readonly Planet[],
  still: boolean
): () => void {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  sky.prepend(canvas);
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  const scene = new Scene();
  scene.background = token(sky, "--star-sky");
  const camera = new PerspectiveCamera(42, 1.6, 0.1, 100);
  camera.position.set(0, 7.2, 5.6);
  camera.lookAt(0, -0.4, 0);

  scene.add(new AmbientLight(0xffffff, 0.5));
  scene.add(new PointLight(token(sky, "--sun-core"), 30, 0, 1.6));

  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(thing: T) => {
    disposables.push(thing);
    return thing;
  };

  scene.add(
    new Mesh(
      track(new SphereGeometry(0.32, 32, 16)),
      track(new MeshBasicMaterial({ color: token(sky, "--sun-core") }))
    )
  );

  const dust = track(new BufferGeometry());
  dust.setAttribute(
    "position",
    new Float32BufferAttribute(starField(600).flat(), 3)
  );
  scene.add(
    new Points(
      dust,
      track(
        new PointsMaterial({
          color: token(sky, "--star-label"),
          size: 0.09,
          sizeAttenuation: true,
        })
      )
    )
  );

  const orbitLine = track(
    new LineBasicMaterial({ color: token(sky, "--star-line") })
  );
  const colours = ["--star-planet", "--star-planet-alt", "--sun-rim"].map(
    (name) => track(new MeshStandardMaterial({ color: token(sky, name) }))
  );
  const hitMaterial = track(new MeshBasicMaterial({ visible: false }));
  const hitGeometry = track(new SphereGeometry(0.4, 8, 6));
  const bodies = planets.map((planet, index) => {
    const ring = track(
      new BufferGeometry().setFromPoints(
        Array.from({ length: 96 }, (_, i) => {
          const a = (i / 96) * Math.PI * 2;
          return new Vector3(
            Math.cos(a) * planet.orbit,
            0,
            Math.sin(a) * planet.orbit
          );
        })
      )
    );
    scene.add(new LineLoop(ring, orbitLine));
    const body = new Mesh(
      track(new SphereGeometry(planet.size, 24, 12)),
      colours[index % colours.length]
    );
    const hit = new Mesh(hitGeometry, hitMaterial);
    hit.userData.href = planet.href;
    body.add(hit);
    scene.add(body);
    return body;
  });

  const labels = [...sky.querySelectorAll<HTMLElement>(".star-map-names li")];
  const projected = new Vector3();
  const started = performance.now();
  let frame = 0;

  function render(now: number): void {
    const seconds = still ? 0 : (now - started) / 1000;
    const { width, height } = sky.getBoundingClientRect();
    bodies.forEach((body, index) => {
      const [x, z] = planetAt(planets[index] as Planet, seconds);
      body.position.set(x, 0, z);
      projected.set(x, 0, z).project(camera);
      labels[index]?.style.setProperty(
        "--x",
        `${((projected.x + 1) / 2) * width}px`
      );
      labels[index]?.style.setProperty(
        "--y",
        `${((1 - projected.y) / 2) * height}px`
      );
    });
    renderer.render(scene, camera);
    frame = still ? 0 : requestAnimationFrame(render);
  }

  function resize(): void {
    const { width, height } = sky.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (still) render(started);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(sky);
  resize();
  if (!still) frame = requestAnimationFrame(render);

  const raycaster = new Raycaster();
  const pointer = new Vector2();
  function planetUnder(event: PointerEvent | MouseEvent): string | undefined {
    const box = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      -((event.clientY - box.top) / box.height) * 2 + 1
    );
    raycaster.setFromCamera(pointer, camera);
    return raycaster
      .intersectObjects(bodies, true)
      .find((hit) => hit.object.userData.href)?.object.userData.href as
      | string
      | undefined;
  }
  canvas.addEventListener("pointermove", (event) => {
    canvas.style.cursor = planetUnder(event) ? "pointer" : "";
  });
  canvas.addEventListener("click", (event) => {
    const href = planetUnder(event);
    if (href) location.assign(href);
  });

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    for (const thing of disposables) thing.dispose();
    renderer.dispose();
  };
}

/**
Opens the star map in a modal dialog, so the browser moves focus into it and
back again. The links under the sky reach every planet by keyboard and screen
reader; the sky itself is a drawing. Without WebGL the links are still there.
*/
export function openStarMap(still: boolean): void {
  if (document.querySelector(".star-map")) return;
  const planets = planetLayout(LANDMARKS);
  const dialog = buildDialog(planets);
  document.body.append(dialog);
  dialog.showModal();

  let stop: (() => void) | undefined;
  try {
    stop = drawSky(
      dialog.querySelector(".star-map-sky") as HTMLElement,
      planets,
      still
    );
  } catch {
    dialog.toggleAttribute("data-flat", true);
  }
  const leave = () => dialog.close();
  window.addEventListener("pagehide", leave, { once: true });
  dialog.addEventListener("close", () => {
    window.removeEventListener("pagehide", leave);
    stop?.();
    dialog.remove();
  });
}
