/* Shared procedural pastries and evidence on a small, on-demand turntable. */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const factories = new URL("../../stage.js", import.meta.url);
let ready;
function loadFactory() {
  window.THREE = THREE;
  if (!ready)
    ready = new Promise((resolve) => {
      if (window.Miniature) return resolve(window.Miniature);
      const script = document.createElement("script");
      script.src = factories;
      script.onload = () => resolve(window.Miniature);
      script.onerror = () => resolve(null);
      document.head.append(script);
    });
  return ready;
}

export async function mount(host) {
  if (navigator.deviceMemory && navigator.deviceMemory <= 2) return null;
  const M = await loadFactory();
  if (!M) return null;
  let renderer;
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
    if (!context) return null;
    renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.className = "cake-stage-canvas";
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  const scene = new THREE.Scene();
  const gallery = new RoomEnvironment();
  const baker = new THREE.PMREMGenerator(renderer);
  const reflections = baker.fromScene(gallery, 0.07, 0.1, 32, { size: 128 });
  scene.environment = reflections.texture;
  scene.environmentIntensity = 0.36;
  gallery.dispose();
  baker.dispose();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 24);
  const model = M.group(scene);
  const trays = Array(8);
  const lighting = M.lighting(scene);
  lighting.sun.intensity = 2.8;
  lighting.sun.shadow.radius = 3;
  const spot = new THREE.SpotLight("#ffd39a", 0, 9, 0.43, 0.64, 1.7);
  spot.position.set(-2.3, 4, 2);
  scene.add(spot, spot.target);
  const disk = M.cyl(scene, 0, -0.105, 0, 1.02, 0.91, 0.18, "#ad8a61", 72);
  const matDay = new THREE.MeshStandardMaterial({ color: "#9b7956", roughness: 0.76 });
  const matNight = new THREE.MeshStandardMaterial({ color: "#46291d", roughness: 0.56 });
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.ShadowMaterial({ opacity: 0.18 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.21;
  shadow.receiveShadow = true;
  scene.add(shadow);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let showing,
    evidence,
    next,
    spin = -0.3,
    lift = 1,
    stageNight = false;
  let idle = 0,
    grab,
    visible = false,
    frame = 0,
    last = 0,
    distance = 4.88,
    tilt = 1.91;
  let invalid = false;
  function resize() {
    const w = Math.max(1, host.clientWidth),
      h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (visible) start();
  }
  function change(target) {
    if (showing) showing.visible = false;
    stageNight = target.night;
    if (stageNight) {
      evidence ??= M.evidence(model, -1);
      showing = evidence;
    } else {
      trays[target.index] ??= M.cake(model, target.index);
      showing = trays[target.index];
    }
    showing.visible = true;
    disk.material = stageNight ? matNight : matDay;
    lighting.ambient.intensity = stageNight ? 0.36 : 1.56;
    lighting.sun.intensity = stageNight ? 0.22 : 2.8;
    lighting.fill.intensity = stageNight ? 0.12 : 0.68;
    scene.environmentIntensity = stageNight ? 0.21 : 0.36;
    spot.intensity = stageNight ? 36 : 0;
  }
  function draw(now) {
    frame = 0;
    if (!visible || document.hidden || invalid) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    if (next) {
      lift = reduced.matches || !showing ? 0 : Math.max(0, lift - dt * 5);
      if (!lift) {
        change(next);
        next = null;
        if (reduced.matches) lift = 1;
      }
    } else lift = reduced.matches ? 1 : Math.min(1, lift + dt * 3.6);
    if (now - idle > 4000 && !grab && !reduced.matches) spin += dt * 0.28;
    model.rotation.y = spin + (1 - lift) * 0.65;
    model.position.y = -(1 - lift) * 0.55;
    model.scale.setScalar(0.88 + lift * 0.12);
    camera.position.set(0, tilt, distance);
    camera.lookAt(0, 0.37, 0);
    renderer.render(scene, camera);
    if (!host.hasAttribute("data-stage-ready")) host.dataset.stageReady = "";
    if (!reduced.matches || next) frame = requestAnimationFrame(draw);
  }
  function start() {
    if (!frame && visible && !document.hidden) {
      last = 0;
      frame = requestAnimationFrame(draw);
    }
  }
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }).observe(host);
  reduced.addEventListener("change", start);
  document.addEventListener("visibilitychange", start);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    invalid = true;
    reflections.dispose();
    delete host.dataset.stageReady;
    canvas.hidden = true;
  });
  canvas.addEventListener("pointerdown", (event) => {
    grab = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (grab?.id !== event.pointerId) return;
    spin += (event.clientX - grab.x) * 0.014;
    tilt = Math.min(3.6, Math.max(0.75, tilt + (event.clientY - grab.y) * 0.018));
    grab.x = event.clientX;
    grab.y = event.clientY;
    idle = performance.now();
    start();
  });
  canvas.addEventListener("lostpointercapture", () => {
    grab = null;
  });
  canvas.addEventListener(
    "wheel",
    (event) => {
      if (document.activeElement !== canvas && !grab && !event.shiftKey) return;
      event.preventDefault();
      distance = Math.max(3.2, Math.min(7.8, distance + event.deltaY * 0.009));
      idle = performance.now();
      start();
    },
    { passive: false },
  );
  canvas.tabIndex = 0;
  canvas.removeAttribute("aria-hidden");
  canvas.setAttribute("aria-label", "立体展台，方向键旋转，按加减键调整远近");
  canvas.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "+", "-"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "ArrowLeft" || event.key === "ArrowRight")
      spin += event.key === "ArrowLeft" ? 0.2 : -0.2;
    else distance = Math.max(3.2, Math.min(7.8, distance + (event.key === "+" ? -0.28 : 0.28)));
    idle = performance.now();
    start();
  });
  resize();
  return {
    select(index, night) {
      if (index < 0 || index > 7) index = 0;
      next = { index, night };
      idle = performance.now();
      start();
    },
  };
}
