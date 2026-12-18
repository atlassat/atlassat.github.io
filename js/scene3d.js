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

  // Earth, cartoon style: flat ocean and land from a land mask, cel-shaded by the sun, puffy clouds, soft rim glow
  const loader = new THREE.TextureLoader();
  const tex = (f) => { const t = loader.load(`assets/earth/${f}`, () => (pending--, kick())); t.anisotropy = 8; return t; };
  let pending = 2;
  const sunView = new THREE.Vector3();
  const earth = new THREE.Group();
  earth.position.copy(C);
  earth.rotation.x = THREE.MathUtils.degToRad(-52);   // North America faces up toward the camera
  scene.add(earth);
  const toonCommon = `
    uniform vec3 sunDir; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    float bands(float d) { return d < 0.0 ? 0.55 : d < 0.4 ? 0.78 : 1.0; }`;
  const earthMat = new THREE.ShaderMaterial({ toneMapped: false,
    uniforms: { mask: { value: tex("earth_specular_2048.jpg") }, sunDir: { value: sunView } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal);
      vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D mask; ${toonCommon}
      void main(){
        float sea = smoothstep(0.35, 0.55, texture2D(mask, vUv).r);          // the mask is white over water
        float lat = abs(vUv.y - 0.5) * 2.0;
        vec3 land = mix(vec3(0.24, 0.66, 0.44), vec3(0.78, 0.68, 0.40), smoothstep(0.15, 0.35, 1.0 - lat) * 0.35);
        land = mix(land, vec3(0.95, 0.97, 1.0), smoothstep(0.78, 0.86, lat));   // polar ice
        vec3 ocean = vec3(0.09, 0.30, 0.68);
        vec3 col = mix(land, ocean, sea);
        // coastline: a thin light edge where land meets water
        float edge = 1.0 - smoothstep(0.0, 0.12, abs(texture2D(mask, vUv).r - 0.45));
        col = mix(col, vec3(0.55, 0.85, 1.0), edge * 0.45);
        // faint grid of meridians and parallels
        float gx = abs(fract(vUv.x * 36.0) - 0.5), gy = abs(fract(vUv.y * 18.0) - 0.5);
        col = mix(col, vec3(1.0), (1.0 - smoothstep(0.0, 0.025, min(gx, gy))) * 0.10);
        float d = dot(normalize(vN), normalize(sunDir));
        col *= bands(d);
        float rim = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 3.0);
        col += vec3(0.30, 0.60, 1.0) * rim * 0.18;
        gl_FragColor = vec4(col, 1.0);
      }` });
  const ground = new THREE.Mesh(new THREE.SphereGeometry(R, 160, 120), earthMat);
  ground.rotation.y = 0.05;
  earth.add(ground);
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(R * 1.008, 120, 90), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { map: { value: tex("earth_clouds_1024.png") }, sunDir: { value: sunView } },
    vertexShader: earthMat.vertexShader,
    fragmentShader: `uniform sampler2D map; ${toonCommon}
      void main(){ float c = smoothstep(0.58, 0.64, texture2D(map, vUv).r);
        float d = dot(normalize(vN), normalize(sunDir));
        gl_FragColor = vec4(vec3(0.95, 0.97, 1.0) * (d < 0.0 ? 0.7 : 0.92), c * 0.75);
      }` }));
  earth.add(clouds);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.03, 120, 90), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(0x7fd0ff) } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 c; varying vec3 vN; varying vec3 vV;
      void main(){ float i = pow(clamp(0.5 - dot(vN, vV), 0., 1.), 1.4);
      gl_FragColor = vec4(c, clamp(i * 2.0, 0., 1.) * 0.32); }` }));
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

  // cartoon props: cel shading with three tones, bright flat colours, glowing accents
  const ramp = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]), 3, 1);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
  const toon = (c, o = {}) => new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: ramp }, o));
  const white = toon(0xf5f7fb), steel = toon(0xa9b8cc), ink = toon(0x24324a), orange = toon(0xff8a3d),
    blue = toon(0x3d7fe0), snow = toon(0xffffff);
  const glowM = (c) => new THREE.MeshBasicMaterial({ color: c });
  const round = (w, h, d, r, m) => {                    // a soft box: capsule edges from scaled spheres + boxes
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w - 2 * r, h, d), m), new THREE.Mesh(new THREE.BoxGeometry(w, h - 2 * r, d), m),
      new THREE.Mesh(new THREE.BoxGeometry(w - 2 * r, h - 2 * r, d + 0.001), m));
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d, 20), m);
      c.rotation.x = Math.PI / 2; c.position.set(sx * (w / 2 - r), sy * (h / 2 - r), 0); g.add(c);
    }
    return g;
  };

  // terminal: a friendly rounded sensor box on a post, orange band, antenna with a glowing status light
  const term = new THREE.Group();
  {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.1, 16), steel); post.position.y = 0.55; term.add(post);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.18, 24), ink); foot.position.y = 0.09; term.add(foot);
    const body = round(1.7, 1.15, 0.9, 0.3, white); body.position.y = 1.65; term.add(body);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.16, 0.92), orange); band.position.y = 1.4; term.add(band);
    const eye = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), glowM(0x7fd0ff)); eye.position.set(-0.4, 1.8, 0.46); term.add(eye);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.3, 10), ink); ant.position.set(0.45, 2.85, 0); term.add(ant);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), glowM(0xffb36b)); led.position.set(0.45, 3.62, 0); term.add(led);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffb36b,
      transparent: true, opacity: 0.25, depthWrite: false })); halo.position.copy(led.position); term.add(halo);
    term.userData = { led, halo };
  }
  term.scale.setScalar(1.5);
  const tPos = surf(A_TERM, 0);
  term.position.copy(tPos.p); upTo(term, tPos.n); scene.add(term);

  // ridge beside the terminal: rounded cartoon hills with snow caps, the blockage
  {
    const hill = (r, h, a, k) => {
      const g = new THREE.Group();
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 24, 1), toon(0x7b6fd0));
      m.position.y = h / 2; g.add(m);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.38, h * 0.38, 24, 1), snow);
      cap.position.y = h - h * 0.19 + 0.01; g.add(cap);
      const q = surf(a, 0); g.position.copy(q.p); upTo(g, q.n); g.scale.setScalar(k); scene.add(g);
    };
    hill(1.9, 3.6, A_TERM - 0.05, 1);
    hill(1.4, 2.4, A_TERM - 0.085, 1);
    hill(1.0, 1.7, A_TERM - 0.03, 0.9);
  }

  // network server: a rounded data hall with glowing stripes and a big ground-station dish
  const srv = new THREE.Group();
  {
    const hall = round(3.4, 1.8, 2.0, 0.35, toon(0x2f4b7a)); hall.position.y = 0.9; srv.add(hall);
    const roof = round(3.6, 0.22, 2.2, 0.1, white); roof.position.y = 1.9; srv.add(roof);
    const glow = glowM(0xff8a3d);
    for (let i = 0; i < 3; i++) {
      const v = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.02), glow);
      v.position.set(0, 0.55 + i * 0.32, 1.01); srv.add(v);
    }
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 1.4, 16), steel); ped.position.set(2.6, 0.7, 0); srv.add(ped);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.35, 40, 16, 0, Math.PI * 2, 0, Math.PI / 3.2),
      toon(0xf5f7fb, { side: THREE.DoubleSide }));
    dish.position.set(2.6, 2.6, 0); dish.rotation.set(Math.PI + 0.5, 0, 0.35); srv.add(dish);
    const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8), ink);
    feed.position.set(2.45, 2.25, 0.2); feed.rotation.set(0.5, 0, 0.35); srv.add(feed);
    const tipS = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), glowM(0xff8a3d)); tipS.position.set(2.3, 1.75, 0.45); srv.add(tipS);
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
    const lc = st === 1 ? 0x3ddc97 : st === 2 ? 0x6db3ff : 0xffb36b;
    term.userData.led.material.color.setHex(lc); term.userData.halo.material.color.setHex(lc);
    term.userData.halo.scale.setScalar(1 + 0.35 * Math.sin(now / 250));
    sunView.copy(sun.position).normalize().transformDirection(camera.matrixWorldInverse);
    srv.userData.glow.color.setHex(st === 4 ? (Math.floor(now / 160) % 2 ? 0xffc08a : 0xff6a1a) : 0xff8a3d);
    clouds.rotation.y = now / 1000 * 0.006;
    const tip = term.localToWorld(new THREE.Vector3(0.45, 3.62, 0));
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
