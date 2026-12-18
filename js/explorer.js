// Contact forecast explorer: runs the world model (js/worldmodel.js) for one static terminal over 24 hours and
// shows what the agent forecasts (q-hat, the windows and their peaks) next to what the terminal meets (blockage).
(function () {
  "use strict";
  const W = window.WorldModel, C = window.Charts, el = C.el;
  const root = document.getElementById("explorer");
  if (!root) return;

  const state = { N: 12, lat: 40, pB: 0.3, qmin: 0.8, seed: 7, t: 0, playing: false };
  const PRESETS = {
    baseline: { N: 12, lat: 40, pB: 0.3, qmin: 0.8, label: "Sparse, 30% blockage" },
    tiny: { N: 4, lat: 40, pB: 0.3, qmin: 0.8, label: "Four satellites" },
    dense: { N: 384, lat: 40, pB: 0.3, qmin: 0.8, label: "Dense constellation" },
    clear: { N: 12, lat: 40, pB: 0, qmin: 0.8, label: "Open sky" },
    equator: { N: 12, lat: 0, pB: 0.3, qmin: 0.8, label: "Equator" },
  };
  const $ = (id) => document.getElementById(id);
  let fc = null;

  function hoursOf(slot) { return slot * W.BASE.dt / 3600; }

  function run() {
    const p = Object.assign({}, W.BASE, { N: state.N, pBlock: state.pB });
    fc = W.forecast(p, state.lat, 0, 24, state.seed);
    if (state.t >= fc.T) state.t = 0;
    if (state.t === 0) { const w = fc.windows.find((w) => w.qPeak >= state.qmin) || fc.windows[0]; if (w) state.t = w.peak; }
    drawTimeline(); drawSky(); drawStats(); syncControls();
  }

  function syncControls() {
    $("ex-lat-v").textContent = `${state.lat}°`;
    $("ex-pb-v").textContent = `${Math.round(state.pB * 100)}%`;
    $("ex-qmin-v").textContent = state.qmin.toFixed(2);
    $("ex-lat").value = state.lat; $("ex-pb").value = state.pB; $("ex-qmin").value = state.qmin;
    root.querySelectorAll('input[name="ex-N"]').forEach((r) => { r.checked = +r.value === state.N; });
    $("ex-time").value = state.t; $("ex-time").max = fc.T - 1;
    const h = hoursOf(state.t), hh = Math.floor(h), mm = Math.round((h - hh) * 60);
    $("ex-time-v").textContent = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")} h`;
  }

  function drawTimeline() {
    const box = $("ex-timeline");
    box.innerHTML = "";
    const Wd = 640, H = 220, m = { l: 44, r: 10, t: 10, b: 54 };
    const svg = el("svg", { viewBox: `0 0 ${Wd} ${H}`, class: "chart", role: "img" }, box);
    el("title", {}, svg).textContent = "Forecast uplink success over 24 hours with contact windows and blockage";
    const x = (t) => m.l + t / fc.T * (Wd - m.l - m.r);
    const y = (v) => H - m.b - v * (H - m.t - m.b);
    const g = el("g", { class: "grid" }, svg);
    for (let h = 0; h <= 24; h += 3) {
      el("line", { x1: x(h * 240), x2: x(h * 240), y1: m.t, y2: H - m.b }, g);
      el("text", { x: x(h * 240), y: H - m.b + 30, class: "tick", "text-anchor": "middle" }, svg).textContent = h;
    }
    [0, 0.5, 1].forEach((v) => {
      el("line", { x1: m.l, x2: Wd - m.r, y1: y(v), y2: y(v) }, g);
      el("text", { x: m.l - 6, y: y(v) + 4, class: "tick", "text-anchor": "end" }, svg).textContent = v;
    });
    // windows
    fc.windows.forEach((w) => {
      const strong = w.qPeak >= state.qmin;
      el("rect", { x: x(w.start), y: m.t, width: Math.max(1, x(w.end) - x(w.start)), height: H - m.t - m.b,
        class: strong ? "win strong" : "win" }, svg);
    });
    // q-hat area
    let d = `M${x(0)},${y(0)}`;
    for (let t = 0; t < fc.T; t++) d += `L${x(t).toFixed(1)},${y(fc.q[t]).toFixed(1)}`;
    d += `L${x(fc.T)},${y(0)}Z`;
    el("path", { d, class: "qarea" }, svg);
    // q_min line
    el("line", { x1: m.l, x2: Wd - m.r, y1: y(state.qmin), y2: y(state.qmin), class: "refline" }, svg);
    el("text", { x: Wd - m.r - 4, y: y(state.qmin) - 4, class: "reflabel", "text-anchor": "end" }, svg)
      .textContent = `strong above ${state.qmin.toFixed(2)}`;
    // peaks
    fc.windows.forEach((w) => {
      if (w.qPeak < state.qmin) return;
      const blocked = !fc.chi[w.peak];
      el("circle", { cx: x(w.peak), cy: y(w.qPeak), r: 3.4, class: blocked ? "peak blocked" : "peak" }, svg);
    });
    // blockage band
    const by = H - m.b + 6;
    el("text", { x: m.l - 6, y: by + 7, class: "tick", "text-anchor": "end" }, svg).textContent = "χ";
    let t = 0;
    while (t < fc.T) {
      if (!fc.chi[t]) {
        let e = t; while (e < fc.T && !fc.chi[e]) e++;
        el("rect", { x: x(t), y: by, width: Math.max(0.8, x(e) - x(t)), height: 9, class: "blockbar" }, svg);
        t = e;
      } else t++;
    }
    el("rect", { x: m.l, y: by, width: Wd - m.l - m.r, height: 9, class: "blockframe" }, svg);
    el("text", { x: (m.l + Wd - m.r) / 2, y: H - 6, class: "axlabel", "text-anchor": "middle" }, svg)
      .textContent = "Time since the last contact (h)";
    el("text", { x: 12, y: (m.t + H - m.b) / 2, class: "axlabel", "text-anchor": "middle",
      transform: `rotate(-90 12 ${(m.t + H - m.b) / 2})` }, svg).textContent = "q̂(t)";
    // cursor
    const cur = el("line", { x1: x(state.t), x2: x(state.t), y1: m.t, y2: by + 9, class: "cursor" }, svg);
    const hit = el("rect", { x: m.l, y: m.t, width: Wd - m.l - m.r, height: by + 9 - m.t, fill: "transparent",
      style: "cursor:pointer" }, svg);
    hit.addEventListener("click", (ev) => {
      const r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * Wd / r.width;
      state.t = Math.max(0, Math.min(fc.T - 1, Math.round((px - m.l) / (Wd - m.l - m.r) * fc.T)));
      cur.setAttribute("x1", x(state.t)); cur.setAttribute("x2", x(state.t));
      drawSky(); syncControls();
    });
    box._cur = { cur, x };
  }

  function drawSky() {
    const box = $("ex-sky");
    box.innerHTML = "";
    const S = 300, c = S / 2, R = 128;
    const svg = el("svg", { viewBox: `0 0 ${S} ${S}`, class: "chart sky", role: "img" }, box);
    el("title", {}, svg).textContent = "Sky view from the terminal: visible satellites by azimuth and elevation";
    const rOf = (e) => R * (90 - e) / 90;
    [0, 30, 60].forEach((e) => {
      el("circle", { cx: c, cy: c, r: rOf(e), class: e === 0 ? "skyedge" : "skyring" }, svg);
      if (e) el("text", { x: c + 3, y: c - rOf(e) + 11, class: "tick" }, svg).textContent = `${e}°`;
    });
    el("circle", { cx: c, cy: c, r: rOf(W.BASE.epsMin), class: "skymask" }, svg);
    [["N", 0], ["E", 90], ["S", 180], ["W", 270]].forEach(([l, a]) => {
      const ar = a * Math.PI / 180;
      el("text", { x: c + (R + 11) * Math.sin(ar), y: c - (R + 11) * Math.cos(ar) + 4, class: "tick",
        "text-anchor": "middle" }, svg).textContent = l;
    });
    const sats = W.skyAt(fc, state.t);
    sats.forEach((s) => {
      const r = rOf(s.elev), px = c + r * Math.sin(s.az), py = c - r * Math.cos(s.az);
      el("line", { x1: c, y1: c, x2: px, y2: py, class: "los", "stroke-opacity": 0.25 + 0.6 * s.ps }, svg);
      const dot = el("circle", { cx: px, cy: py, r: 5.5, class: "sat", "fill-opacity": 0.25 + 0.75 * s.ps }, svg);
      el("title", {}, dot).textContent = `Satellite ${s.j + 1}: elevation ${s.elev.toFixed(1)}°, ` +
        `margin ${s.margin.toFixed(1)} dB, p(ε) = ${s.ps.toFixed(2)}`;
    });
    el("rect", { x: c - 5, y: c - 5, width: 10, height: 10, class: "term" }, svg);
    const blocked = !fc.chi[state.t];
    const lbl = $("ex-sky-cap");
    lbl.textContent = sats.length
      ? `${sats.length} satellite${sats.length > 1 ? "s" : ""} above the ${W.BASE.epsMin}° mask, q̂ = ${fc.q[state.t].toFixed(2)}` +
        (blocked ? ", but the terminal is blocked (χ = 0)." : ".")
      : `No satellite above the ${W.BASE.epsMin}° mask.` + (blocked ? " The terminal is also blocked." : "");
  }

  function drawStats() {
    const ws = fc.windows, strong = ws.filter((w) => w.qPeak >= state.qmin);
    const gaps = [];
    for (let i = 1; i < ws.length; i++) gaps.push(hoursOf(ws[i].start - ws[i - 1].end));
    gaps.sort((a, b) => a - b);
    const med = gaps.length ? gaps[Math.floor(gaps.length / 2)] : null;
    let vis = 0; for (let t = 0; t < fc.T; t++) if (fc.nvis[t] > 0) vis++;
    const peakBlocked = strong.filter((w) => !fc.chi[w.peak]).length;
    const rows = [
      ["Passes in 24 h", `${ws.length}`],
      ["Strong passes", `${strong.length}`],
      ["Satellite in view", `${Math.round(100 * vis / fc.T)}%`],
      ["Median gap between passes", med === null ? "–" : `${med.toFixed(1)} h`],
      ["Longest gap", gaps.length ? `${gaps[gaps.length - 1].toFixed(1)} h` : "–"],
      ["Strong peaks hit by blockage", strong.length ? `${peakBlocked} of ${strong.length}` : "–"],
    ];
    const tb = $("ex-stats");
    tb.innerHTML = rows.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join("");
  }

  // ---- controls ----
  root.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => {
    Object.assign(state, PRESETS[b.dataset.preset]); state.t = 0; run();
  }));
  root.querySelectorAll('input[name="ex-N"]').forEach((r) => r.addEventListener("change", () => { state.N = +r.value; run(); }));
  $("ex-lat").addEventListener("input", (e) => { state.lat = +e.target.value; $("ex-lat-v").textContent = `${state.lat}°`; });
  $("ex-lat").addEventListener("change", run);
  $("ex-pb").addEventListener("input", (e) => { state.pB = +e.target.value; run(); });
  $("ex-qmin").addEventListener("input", (e) => { state.qmin = +e.target.value; drawTimeline(); drawStats(); syncControls(); });
  $("ex-seed").addEventListener("click", () => { state.seed = (state.seed * 7919 + 13) % 100003; run(); });
  $("ex-time").addEventListener("input", (e) => {
    state.t = +e.target.value; drawSky(); syncControls();
    const c = $("ex-timeline")._cur; if (c) { c.cur.setAttribute("x1", c.x(state.t)); c.cur.setAttribute("x2", c.x(state.t)); }
  });
  $("ex-next").addEventListener("click", () => {
    const w = fc.windows.find((w) => w.peak > state.t) || fc.windows[0];
    if (w) { state.t = w.peak; drawSky(); syncControls(); const c = $("ex-timeline")._cur;
      c.cur.setAttribute("x1", c.x(state.t)); c.cur.setAttribute("x2", c.x(state.t)); }
  });
  let timer = null;
  $("ex-play").addEventListener("click", () => {
    state.playing = !state.playing;
    $("ex-play").textContent = state.playing ? "Pause" : "Play";
    $("ex-play").setAttribute("aria-pressed", state.playing);
    if (state.playing) timer = setInterval(() => {
      state.t = (state.t + 2) % fc.T; drawSky(); syncControls();
      const c = $("ex-timeline")._cur; c.cur.setAttribute("x1", c.x(state.t)); c.cur.setAttribute("x2", c.x(state.t));
    }, 60); else clearInterval(timer);
  });

  run();
})();
