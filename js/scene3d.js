// 3D backdrop of the hero contact: a photo-textured Earth with clouds and atmosphere, detailed satellites on the
// orbit, the IoT terminal beside a ridge, and the network server with its ground-station dish.
// hero.js keeps the story (beams, packets, labels, plan card) in the SVG on top. It publishes its clock in
// window.__heroT, and this module returns the projected positions in window.__hero3d, in SVG viewBox units.
import * as THREE from "./vendor/three.module.min.js";
import { buildSatellite } from "./satmodel.js";

const svg = document.getElementById("hero-anim");
const fig = svg && svg.closest(".scene");
if (svg && fig) {
  try { start(); } catch (e) { console.warn("3D scene unavailable", e); }
}

function start() {
  const VB = { x: 50, y: 40, w: 1100, h: 420 };
  const LOOP = 14, A_TERM = -0.2, A_SRV = 0.2;
  const R = 100, ALT = 11, F = 0.78;                 // Earth radius, orbit height, hero angle -> orbit angle
  const C = new THREE.Vector3(0, -R, 0);             // Earth centre: the top of the Earth is the origin

  const canvas = document.createElement("canvas");
  canvas.className = "earth3d";
  canvas.setAttribute("aria-hidden", "true");
  fig.insertBefore(canvas, svg);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 2.6, 0.5, 2000);
  camera.position.set(0, 9, 62);
  camera.lookAt(0, 4.5, 0);

  // light: the sun high on the left, a cool fill from the right
  const sun = new THREE.DirectionalLight(0xffffff, 3.4);
  sun.position.set(-60, 70, 60);
  scene.add(sun, new THREE.AmbientLight(0x31476e, 0.55));
  const fill = new THREE.DirectionalLight(0x7fb0ff, 0.6);
  fill.position.set(60, 10, 30); scene.add(fill);

  // stars far behind
  {
    const n = 900, pos = new Float32Array(n * 3);
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 900; pos[i * 3 + 1] = -40 + rnd() * 320; pos[i * 3 + 2] = -400 - rnd() * 200;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false,
      transparent: true, opacity: 0.75 })));
  }

  // Earth: day map, relief, ocean glint, clouds and a thin blue atmosphere
  const loader = new THREE.TextureLoader();
  const tex = (f, srgb) => { const t = loader.load(`assets/earth/${f}`, () => (pending--, kick()));
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  let pending = 4;
  const earth = new THREE.Group();
  earth.position.copy(C);
  // North America faces up toward the camera: lat 38 N at the top of the sphere
  earth.rotation.x = THREE.MathUtils.degToRad(-52);
  scene.add(earth);
  const ground = new THREE.Mesh(new THREE.SphereGeometry(R, 160, 120), new THREE.MeshPhongMaterial({
    map: tex("earth_atmos_2048.jpg", true), normalMap: tex("earth_normal_2048.jpg"), normalScale: new THREE.Vector2(0.9, 0.9),
    specularMap: tex("earth_specular_2048.jpg"), specular: new THREE.Color(0x3a5a80), shininess: 18 }));
  ground.rotation.y = 0.05;
  earth.add(ground);
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(R * 1.006, 120, 90), new THREE.MeshLambertMaterial({
    map: tex("earth_clouds_1024.png", true), transparent: true, opacity: 0.85, depthWrite: false }));
  earth.add(clouds);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.018, 120, 90), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(0x8cc4ff) } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 c; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(clamp(1.0 - abs(dot(vN, vV)) , 0., 1.), 1.0); float i = pow(clamp(0.45 - dot(vN, vV), 0., 1.), 1.5);
      gl_FragColor = vec4(c, clamp(i * 2.0, 0., 1.) * 0.42); }` }));
  atmo.position.copy(C);
  scene.add(atmo);

  // points on the surface and the orbit, in the plane z = zp that faces the camera
  const ZP = 6;
  const surf = (a, h) => {                           // a: hero angle, h: height above ground
    const th = a * F;
    const n = new THREE.Vector3(Math.sin(th), Math.cos(th), 0);
    const z = ZP, r = R + h;
    // lift the point onto the sphere at depth z
    const k = Math.sqrt(Math.max(r * r - z * z, 1));
    return { p: new THREE.Vector3(C.x + n.x * k, C.y + n.y * k, z), n: new THREE.Vector3(n.x * k, n.y * k, z).normalize() };
  };
  const upTo = (obj, n) => obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);

  const metal = new THREE.MeshStandardMaterial({ color: 0xc8d0da, metalness: 0.85, roughness: 0.3 });
  const shell = new THREE.MeshStandardMaterial({ color: 0xf2f5f9, metalness: 0.05, roughness: 0.45 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b2533, metalness: 0.7, roughness: 0.35 });

  // terminal: weatherproof box on a short mast, small solar panel, whip antenna with a status LED
  const term = new THREE.Group();
  {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.2, 12), metal); mast.position.y = 0.6; term.add(mast);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.8), shell); box.position.y = 1.55; term.add(box);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.12, 0.88), metal); lid.position.y = 2.04; term.add(lid);
    const pv = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.7), new THREE.MeshStandardMaterial({ color: 0x1d3f8f,
      metalness: 0.5, roughness: 0.25, emissive: 0x0a1a40, emissiveIntensity: 0.4 }));
    pv.position.set(0, 2.25, 0); pv.rotation.x = -0.35; term.add(pv);
    const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.5, 8), dark); whip.position.set(0.5, 2.85, 0); term.add(whip);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffb36b }));
    led.position.set(0.5, 3.65, 0); term.add(led);
    term.userData.led = led;
  }
  term.scale.setScalar(1.5);
  const tPos = surf(A_TERM, 0);
  term.position.copy(tPos.p); upTo(term, tPos.n); scene.add(term);

  // ridge beside the terminal: the blockage
  {
    const g = new THREE.ConeGeometry(2.6, 3.4, 9, 3);
    const pa = g.attributes.position;
    let s = 3; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < pa.count; i++) if (pa.getY(i) < 1.6) {
      pa.setX(i, pa.getX(i) * (0.8 + rnd() * 0.45)); pa.setZ(i, pa.getZ(i) * (0.8 + rnd() * 0.45));
      pa.setY(i, pa.getY(i) + (rnd() - 0.5) * 0.5);
    }
    g.computeVertexNormals();
    const rock = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x6b6458, roughness: 0.95, flatShading: true }));
    const rPos = surf(A_TERM - 0.055, 1.3);
    rock.position.copy(rPos.p); upTo(rock, rPos.n); scene.add(rock);
    const rock2 = rock.clone(); rock2.scale.set(0.6, 0.55, 0.6);
    const r2 = surf(A_TERM - 0.09, 0.6); rock2.position.copy(r2.p); upTo(rock2, r2.n); scene.add(rock2);
  }

  // network server: a small data hall with lit vents and a ground-station dish
  const srv = new THREE.Group();
  {
    const hall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.7, 2.2), new THREE.MeshStandardMaterial({ color: 0x2a3442,
      metalness: 0.6, roughness: 0.4 }));
    hall.position.y = 0.85; srv.add(hall);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 2.4), metal); roof.position.y = 1.77; srv.add(roof);
    const glow = new THREE.MeshBasicMaterial({ color: 0xff8a3d });
    for (let i = 0; i < 4; i++) {
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.02), glow);
      v.position.set(-1.1 + i * 0.72, 1.15, 1.11); srv.add(v);
      const v2 = v.clone(); v2.position.y = 0.75; srv.add(v2);
    }
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 1.4, 12), metal); ped.position.set(2.6, 0.7, 0); srv.add(ped);
    const dishM = new THREE.MeshStandardMaterial({ color: 0xf4f6fa, metalness: 0.15, roughness: 0.4, side: THREE.DoubleSide });
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.3, 40, 16, 0, Math.PI * 2, 0, Math.PI / 3.4), dishM);
    dish.position.set(2.6, 2.6, 0); dish.rotation.set(Math.PI + 0.5, 0, 0.35); srv.add(dish);
    const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8), metal);
    feed.position.set(2.45, 2.25, 0.2); feed.rotation.set(0.5, 0, 0.35); srv.add(feed);
    srv.userData.glow = glow;
  }
  const sPos = surf(A_SRV, 0);
  srv.scale.setScalar(1.25); srv.position.copy(sPos.p); upTo(srv, sPos.n); scene.add(srv);

  // orbit, dotted
  {
    const pts = [];
    for (let a = -0.75; a <= 0.75; a += 0.004) pts.push(surf(a, ALT).p);
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(g, new THREE.LineDashedMaterial({ color: 0xbfd6ff, dashSize: 0.35, gapSize: 0.9,
      transparent: true, opacity: 0.45 }));
    line.computeLineDistances(); scene.add(line);
  }

  const sats = [0, 1, 2, 3].map(() => { const s = buildSatellite(); s.scale.setScalar(1.05); scene.add(s); return s; });

  // projection to SVG viewBox units (the SVG letterboxes with preserveAspectRatio meet)
  let cw = 1, ch = 1;
  const tmp = new THREE.Vector3();
  function toSvg(v) {
    tmp.copy(v).project(camera);
    const px = (tmp.x + 1) / 2 * cw, py = (1 - tmp.y) / 2 * ch;
    const s = Math.min(cw / VB.w, ch / VB.h), ox = (cw - VB.w * s) / 2, oy = (ch - VB.h * s) / 2;
    return [VB.x + (px - ox) / s, VB.y + (py - oy) / s];
  }
  function resize() {
    const r = svg.getBoundingClientRect();
    cw = Math.max(1, r.width); ch = Math.max(1, r.height);
    canvas.style.width = cw + "px"; canvas.style.height = ch + "px";
    renderer.setSize(cw, ch, false);
    camera.aspect = cw / ch;
    // keep the framing of the viewBox when the panel is wider or taller than it
    camera.fov = 30 * Math.max(1, (VB.w / VB.h) / camera.aspect);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(svg); resize();

  let visible = true;
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(fig);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const nrm = new THREE.Vector3();

  function update(now) {
    const t = typeof window.__heroT === "number" ? window.__heroT : 12.2;
    const satOut = sats.map((s, j) => {
      const a = -0.45 + ((t / LOOP) * 0.225 + j * 0.225) % 0.9;
      const q = surf(a, ALT);
      s.position.copy(q.p);
      nrm.copy(q.n);
      upTo(s, nrm);
      s.rotateX(1.15); s.rotateZ(0.08);
      s.userData.wings.rotation.x = 0.35 * Math.sin(now / 2400 + j);
      s.userData.tip.material.color.setHex(Math.floor(now / 600 + j) % 2 ? 0xff8a3d : 0x5a2a10);
      return { a, p: toSvg(q.p.clone().addScaledVector(q.n, -1.1)) };
    });
    const st = window.__heroStep;
    term.userData.led.material.color.setHex(st === 1 ? 0x3ddc97 : st === 2 ? 0x6db3ff : 0xffb36b);
    srv.userData.glow.color.setHex(st === 4 ? (Math.floor(now / 160) % 2 ? 0xffc08a : 0xff6a1a) : 0xff8a3d);
    clouds.rotation.y = now / 1000 * 0.006;
    const tip = term.localToWorld(new THREE.Vector3(0.5, 3.65, 0));
    window.__hero3d = {
      ready: pending <= 0,
      T: toSvg(tip),
      termLabel: toSvg(surf(A_TERM, -2.2).p),
      S: toSvg(srv.localToWorld(new THREE.Vector3(2.6, 3.0, 0))),
      srvTop: toSvg(srv.localToWorld(new THREE.Vector3(0, 2.4, 0))),
      srvLabel: toSvg(surf(A_SRV, -2.2).p),
      sats: satOut,
    };
    renderer.render(scene, camera);
  }

  let started = false;
  function kick() {
    if (pending > 0) return;
    if (!started) { started = true; svg.classList.add("has3d"); window.dispatchEvent(new Event("hero3d")); }
    if (reduce) update(performance.now());
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || document.hidden || reduce) return;
    update(now);
  }
  update(performance.now());
  requestAnimationFrame(frame);
}
