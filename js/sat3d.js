// A 3D satellite that flies across the hero, lit by the sun, on a shallow arc that comes close mid-screen.
import * as THREE from "./vendor/three.module.min.js";
import { buildSatellite } from "./satmodel.js";

const hero = document.querySelector(".hero");
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (hero && !reduce) start();

function start() {
  const canvas = document.createElement("canvas");
  canvas.className = "sat3d";
  canvas.setAttribute("aria-hidden", "true");
  hero.prepend(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 20);

  scene.add(new THREE.HemisphereLight(0x9cc7ff, 0x0d2a52, 0.55));
  const sun = new THREE.DirectionalLight(0xfff3e0, 4.2);
  sun.position.set(-8, 6, 10); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x6fa8ff, 1.4);
  rim.position.set(9, -3, -6); scene.add(rim);

  const sat = buildSatellite();
  sat.scale.setScalar(0.42);
  scene.add(sat);

  const PASS = 20, GAP = 5, LOOP = PASS + GAP;   // seconds
  let w = 1, h = 1;
  function resize() {
    const r = hero.getBoundingClientRect();
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(hero); resize();

  // Screen point (fractions of the hero) at depth z -> world point.
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  function world(fx, fy, z) {
    const d = camera.position.z - z;
    const vh = 2 * tanHalf * d, vw = vh * camera.aspect;
    return new THREE.Vector3((fx - 0.5) * vw, (0.5 - fy) * vh, z);
  }

  let visible = true, paused = false, t0 = performance.now(), tPaused = 0, last = 0;
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(hero);
  const pauseBtn = document.getElementById("hero-pause");
  if (pauseBtn) pauseBtn.addEventListener("click", () => { paused = !paused; });

  const prev = new THREE.Vector3();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    if (paused) { tPaused += now - last; last = now; return; }
    last = now;
    const t = ((now - t0 - tPaused) / 1000) % LOOP;
    if (t > PASS) { sat.visible = false; renderer.render(scene, camera); return; }
    sat.visible = true;
    const u = t / PASS;                                   // 0 -> 1 across the screen
    const s = Math.sin(Math.PI * u);
    const z = -9 + 10 * s;                                // far at the edges, close in the middle
    const fy = 0.5 - 0.08 * s;                           // shallow arc above the scene
    const p = world(-0.18 + 1.36 * u, fy, z);
    prev.copy(sat.position);
    sat.position.copy(p);
    // Fly along the path, nose a little down toward Earth, panels slowly tracking the sun.
    sat.rotation.set(0.95 + 0.12 * Math.sin(u * 5), -0.5 + 1.0 * u, 0.1 * Math.sin(u * 3.1));
    sat.userData.wings.rotation.x = 0.4 * Math.sin(now / 2600);
    sat.userData.tip.material.color.setHex(Math.floor(now / 600) % 2 ? 0xff8a3d : 0x5a2a10);
    renderer.render(scene, camera);
  }
  requestAnimationFrame((n) => { last = n; t0 = n; frame(n); });
}
