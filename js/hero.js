// Hero animation: one contact of ATLAS, looped.
// Satellites pass overhead, the terminal listens for a beacon and transmits on it, a satellite forwards the message,
// the agent at the server weighs rules and a multi-pass plan, and the ACK carries the cheapest back to the terminal.
(function () {
  "use strict";
  const svg = document.getElementById("hero-anim");
  if (!svg) return;
  const NS = "http://www.w3.org/2000/svg";
  const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); (p || svg).appendChild(e); return e; };

  const W = 1200, H = 460, CX = 600, CY = 1920, RE = 1600, RO = 1750;
  const P = (r, a) => [CX + r * Math.sin(a), CY - r * Math.cos(a)];
  const LOOP = 14;

  // --- static scene ---
  const defs = el("defs", {});
  defs.innerHTML = `
    <radialGradient id="glow" cx="50%" cy="0%" r="60%"><stop offset="0" stop-color="#5aa9ff" stop-opacity=".55"/><stop offset="1" stop-color="#5aa9ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="earth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d4f91"/><stop offset=".25" stop-color="#0d2a52"/><stop offset="1" stop-color="#06142a"/></linearGradient>
    <filter id="blur"><feGaussianBlur stdDeviation="6"/></filter>`;
  const rnd = (() => { let s = 11; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const stars = el("g", { class: "stars flat" });
  for (let i = 0; i < 110; i++) {
    const x = rnd() * W, y = rnd() * 300;
    el("circle", { cx: x, cy: y, r: rnd() < 0.15 ? 1.4 : 0.8, fill: "#fff", opacity: 0.25 + rnd() * 0.6,
      style: `animation-delay:${(rnd() * 4).toFixed(2)}s` }, stars);
  }
  el("ellipse", { class: "flat", cx: CX, cy: CY - RE + 10, rx: 760, ry: 70, fill: "url(#glow)", filter: "url(#blur)" });
  el("circle", { class: "flat", cx: CX, cy: CY, r: RE, fill: "url(#earth)", stroke: "#7cc0ff", "stroke-opacity": 0.6, "stroke-width": 1.5 });
  el("circle", { class: "flat", cx: CX, cy: CY, r: RO, fill: "none", stroke: "#fff", "stroke-opacity": 0.18, "stroke-dasharray": "2 6" });

  const aTerm = -0.2, aSrv = 0.2;
  const [tx, ty] = P(RE, aTerm), [sx, sy] = P(RE, aSrv);
  // blockage: a ridge next to the terminal
  el("path", { class: "flat", d: `M${tx - 64},${ty + 14} L${tx - 44},${ty - 26} L${tx - 30},${ty - 8} L${tx - 20},${ty + 10}Z`, fill: "#16345c", stroke: "#4c79ad" });
  // terminal
  const term = el("g", { class: "flat", transform: `translate(${tx},${ty}) rotate(${aTerm * 180 / Math.PI})` });
  el("rect", { x: -11, y: -16, width: 22, height: 14, rx: 2, fill: "#e8f1ff", stroke: "#9cc7ff" }, term);
  el("line", { x1: 6, y1: -16, x2: 6, y2: -30, stroke: "#e8f1ff", "stroke-width": 1.5 }, term);
  const termDot = el("circle", { cx: 6, cy: -31, r: 2.6, fill: "#ffb36b" }, term);
  const termLbl = el("text", { x: tx - 6, y: ty + 40, class: "lbl", "text-anchor": "middle" });
  termLbl.textContent = "IoT terminal";
  const termState = el("text", { x: tx - 6, y: ty + 58, class: "lbl dim", "text-anchor": "middle" });
  // server with the agent
  const srv = el("g", { transform: `translate(${sx},${sy}) rotate(${aSrv * 180 / Math.PI})` });
  const srvBox = el("rect", { x: -54, y: -40, width: 108, height: 36, rx: 5, fill: "#2a1606", stroke: "#ff8a3d" }, srv);
  el("text", { x: 0, y: -17, class: "lbl agent", "text-anchor": "middle" }, srv).textContent = "ATLAS agent";
  el("line", { x1: 0, y1: -4, x2: 0, y2: 6, stroke: "#ff8a3d" }, srv);
  const srvLbl = el("text", { x: sx + 8, y: sy + 40, class: "lbl", "text-anchor": "middle" });
  srvLbl.textContent = "network server";

  // plan card: forecast windows and the actions of the plan
  const card = el("g", { transform: "translate(830,44)" });
  el("rect", { x: 0, y: 0, width: 300, height: 132, rx: 8, fill: "#0b1730", stroke: "#2f4a72" }, card);
  el("text", { x: 14, y: 22, class: "lbl" }, card).textContent = "Forecast passes of terminal k";
  const peaks = [0.35, 0.92, 0.55, 0.25, 0.88], acts = ["SKIP", "LV", "SKIP", "SKIP", "TX"];
  const bars = [], actT = [];
  peaks.forEach((p, i) => {
    const x = 20 + i * 56, h = 64 * p;
    bars.push(el("rect", { x, y: 100 - h, width: 40, height: h, rx: 3, fill: "#2b5d9c" }, card));
    actT.push(el("text", { x: x + 20, y: 120, class: "act", "text-anchor": "middle", opacity: 0 }, card));
    actT[i].textContent = acts[i];
  });
  el("line", { x1: 14, y1: 100, x2: 290, y2: 100, stroke: "#5b7aa6" }, card);

  // moving parts
  const sats = [0, 1, 2, 3].map(() => {
    const g = el("g", { class: "flat" });
    el("rect", { x: -8, y: -6, width: 16, height: 12, rx: 1.5, fill: "#dfe6ef", stroke: "#8aa0bb" }, g);
    el("rect", { x: -30, y: -3.5, width: 19, height: 7, fill: "#3d6fd1", stroke: "#9cbcf5", "stroke-width": 0.6 }, g);
    el("rect", { x: 11, y: -3.5, width: 19, height: 7, fill: "#3d6fd1", stroke: "#9cbcf5", "stroke-width": 0.6 }, g);
    return g;
  });
  const beacon = el("line", { class: "beacon", stroke: "#3ddc97", "stroke-width": 2, "stroke-dasharray": "7 7", opacity: 0 });
  const ring = el("circle", { r: 0, fill: "none", stroke: "#3ddc97", "stroke-width": 1.5, opacity: 0 });
  const pkt = el("circle", { r: 6, opacity: 0 });
  const trail = el("line", { "stroke-width": 1.6, opacity: 0 });
  const caption = document.getElementById("hero-cap");

  const STEPS = [
    [0, 3, "Between useful passes the terminal sleeps."],
    [3, 5.5, "In a strong pass it listens for a beacon, which shows a clear line of sight."],
    [5.5, 7, "It transmits on the beacon."],
    [7, 8.5, "A satellite forwards the message to the network server."],
    [8.5, 11, "ATLAS forecasts the next passes and prices tuned rules against a multi-pass plan."],
    [11, 14, "The acknowledgment carries the cheapest back: a rule index or a plan of a few bytes."],
  ];

  const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  const ease = (u) => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
  let lastStep = -1;

  const at = (e, x, y) => { e.setAttribute("x", x); e.setAttribute("y", y); };
  function frame(tsec) {
    const t = tsec % LOOP;
    window.__heroT = t;
    const g3 = window.__hero3d && window.__hero3d.ready ? window.__hero3d : null;
    // satellites: slow drift, wrapped, one near the terminal during the link phase
    const pos = sats.map((g, j) => {
      let a = -0.45 + ((t / LOOP) * 0.225 + j * 0.225) % 0.9;
      const p = P(RO, a);
      g.setAttribute("transform", `translate(${p[0]},${p[1]}) rotate(${a * 180 / Math.PI})`);
      return { a, p };
    });
    const sp = g3 ? g3.sats : pos;
    const near = (ang) => sp.reduce((b, s) => (Math.abs(s.a - ang) < Math.abs(b.a - ang) ? s : b)).p;
    const sT = near(aTerm), sS = near(aSrv);
    let T = [tx + 6 * Math.cos(aTerm), ty - 31], S = [sx, sy - 40];
    if (g3) {
      T = g3.T; S = g3.S;
      srv.setAttribute("transform", `translate(${g3.srvTop[0]},${g3.srvTop[1] - 8})`);
      at(termLbl, g3.termLabel[0], g3.termLabel[1]); at(termState, g3.termLabel[0], g3.termLabel[1] + 18);
      at(srvLbl, g3.srvLabel[0], g3.srvLabel[1]);
    }

    let step = STEPS.findIndex(([a, b]) => t >= a && t < b);
    window.__heroStep = step;
    if (step !== lastStep) { caption.textContent = STEPS[step][2]; lastStep = step; caption.classList.remove("in"); void caption.offsetWidth; caption.classList.add("in"); }
    beacon.setAttribute("opacity", 0); ring.setAttribute("opacity", 0); pkt.setAttribute("opacity", 0); trail.setAttribute("opacity", 0);
    srvBox.setAttribute("stroke-width", 1); termDot.setAttribute("fill", "#ffb36b");
    termState.textContent = "sleeping";

    if (step === 1) {
      termState.textContent = "listening";
      termDot.setAttribute("fill", "#3ddc97");
      const u = (t - 3) / 2.5;
      beacon.setAttribute("x1", sT[0]); beacon.setAttribute("y1", sT[1]); beacon.setAttribute("x2", T[0]); beacon.setAttribute("y2", T[1]);
      beacon.setAttribute("stroke-dashoffset", -t * 40); beacon.setAttribute("opacity", 0.35 + 0.6 * Math.abs(Math.sin(u * Math.PI * 2)));
      ring.setAttribute("cx", T[0]); ring.setAttribute("cy", T[1]); ring.setAttribute("r", 6 + (u * 3 % 1) * 22);
      ring.setAttribute("opacity", 1 - (u * 3 % 1));
    }
    const fly = (A, B, u, color) => {
      const q = lerp(A, B, ease(u));
      pkt.setAttribute("cx", q[0]); pkt.setAttribute("cy", q[1]); pkt.setAttribute("fill", color); pkt.setAttribute("opacity", 1);
      trail.setAttribute("x1", A[0]); trail.setAttribute("y1", A[1]); trail.setAttribute("x2", q[0]); trail.setAttribute("y2", q[1]);
      trail.setAttribute("stroke", color); trail.setAttribute("opacity", 0.55);
    };
    if (step === 2) { termState.textContent = "transmitting"; fly(T, sT, (t - 5.5) / 1.5, "#6db3ff"); }
    if (step === 3) fly(sS, S, (t - 7) / 1.5, "#6db3ff");
    if (step === 4) srvBox.setAttribute("stroke-width", 1.5 + 1.5 * Math.abs(Math.sin((t - 8.5) * 4)));
    if (step === 5) {
      const u = (t - 11) / 3;
      if (u < 0.45) fly(S, sS, u / 0.45, "#ff8a3d"); else fly(sT, T, (u - 0.45) / 0.45, "#ff8a3d");
      if (u > 0.9) termState.textContent = "follows the plan";
    }
    // plan card: actions appear while the agent plans and stay until the loop restarts
    actT.forEach((e, i) => {
      const on = t >= 8.7 + i * 0.4;
      e.setAttribute("opacity", on ? 1 : 0);
      bars[i].setAttribute("fill", on ? (acts[i] === "SKIP" ? "#33465f" : acts[i] === "TX" ? "#ff8a3d" : "#3ddc97") : "#2b5d9c");
    });
  }

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) { frame(12.2); window.addEventListener("hero3d", () => requestAnimationFrame(() => frame(12.2))); return; }
  let t0 = null, running = true;
  const btn = document.getElementById("hero-pause");
  let paused = 0, pauseAt = 0;
  function loop(ts) {
    if (t0 === null) t0 = ts;
    if (running) frame((ts - t0 - paused) / 1000);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  if (btn) btn.addEventListener("click", () => {
    running = !running;
    if (!running) pauseAt = performance.now(); else paused += performance.now() - pauseAt;
    btn.textContent = running ? "Pause" : "Play";
    btn.setAttribute("aria-pressed", String(!running));
  });
})();
