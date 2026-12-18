// A 3D satellite that flies across the hero, lit by the sun, on a shallow arc that comes close mid-screen.
import * as THREE from "./vendor/three.module.min.js";

const hero = document.querySelector(".hero");
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (hero && !reduce) start();

function panelTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 256;
  const g = c.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 512, 256);
  grd.addColorStop(0, "#1b3f8f"); grd.addColorStop(0.5, "#0f2a66"); grd.addColorStop(1, "#1a3c86");
  g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = "rgba(170, 200, 255, .55)"; g.lineWidth = 2;
  for (let x = 0; x <= 512; x += 512 / 10) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
  for (let y = 0; y <= 256; y += 256 / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  g.strokeStyle = "rgba(220, 230, 245, .9)"; g.lineWidth = 8; g.strokeRect(4, 4, 504, 248);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function foilTexture() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#e0b43a"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {           // crinkles of the multilayer insulation
    g.strokeStyle = `rgba(${Math.random() < 0.5 ? "255,236,170" : "120,85,10"}, ${0.15 + Math.random() * 0.25})`;
    g.lineWidth = 1 + Math.random() * 3;
    g.beginPath();
    const x = Math.random() * 256, y = Math.random() * 256;
    g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 80, y + (Math.random() - 0.5) * 80); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildSatellite() {
  const sat = new THREE.Group();
  const foil = new THREE.MeshStandardMaterial({ map: foilTexture(), metalness: 0.7, roughness: 0.28, emissive: 0x3a2a05, emissiveIntensity: 0.4 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xdfe5ee, metalness: 0.9, roughness: 0.25 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f6fa, metalness: 0.1, roughness: 0.5 });
  const cells = new THREE.MeshStandardMaterial({ map: panelTexture(), metalness: 0.45, roughness: 0.3,
    emissive: 0x0a1a40, emissiveIntensity: 0.35 });
  const back = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, metalness: 0.6, roughness: 0.5 });

  const bus = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.9), foil);
  sat.add(bus);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.36, 0.18), silver);
  band.position.z = 0.6; sat.add(band);
  const band2 = band.clone(); band2.position.z = -0.6; sat.add(band2);

  const wings = new THREE.Group();
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 12), silver);
    arm.rotation.z = Math.PI / 2; arm.position.x = s * 1.1; wings.add(arm);
    const wing = new THREE.Group();
    for (let k = 0; k < 2; k++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 1.25), [back, back, cells, back, back, back]);
      p.position.x = s * (2.55 + k * 1.98);
      wing.add(p);
    }
    wings.add(wing);
  }
  sat.add(wings);

  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 16, 0, Math.PI * 2, 0, Math.PI / 3.2), white);
  dish.rotation.x = Math.PI; dish.position.set(0, -1.15, 0.2);
  const dish2 = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 3.2),
    new THREE.MeshStandardMaterial({ color: 0xc9d0da, metalness: 0.3, roughness: 0.6, side: THREE.BackSide }));
  dish2.rotation.x = Math.PI; dish2.position.copy(dish.position);
  const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8), silver);
  feed.position.set(0, -1.05, 0.2);
  sat.add(dish, dish2, feed);

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), silver);
  rod.position.set(0.35, 1.2, -0.5); sat.add(rod);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xff8a3d }));
  tip.position.set(0.35, 1.78, -0.5); sat.add(tip);

  sat.userData = { wings, tip };
  return sat;
}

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
