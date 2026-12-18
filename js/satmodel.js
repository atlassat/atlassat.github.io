// Shared 3D satellite model: gold-foil bus, two solar wings, a dish toward Earth, a blinking antenna tip.
import * as THREE from "./vendor/three.module.min.js";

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

export function buildSatellite() {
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

