// Small dependency-free SVG charts: line charts with log or linear axes, error bars, scatter, heatmap.
(function (global) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function scale(type, d0, d1, r0, r1) {
    if (type === "log") {
      const l0 = Math.log(d0), l1 = Math.log(d1);
      const f = (v) => r0 + (Math.log(v) - l0) / (l1 - l0) * (r1 - r0);
      f.inv = (x) => Math.exp(l0 + (x - r0) / (r1 - r0) * (l1 - l0));
      return f;
    }
    const f = (v) => r0 + (v - d0) / (d1 - d0) * (r1 - r0);
    f.inv = (x) => d0 + (x - r0) / (r1 - r0) * (d1 - d0);
    return f;
  }

  function fmt(v) {
    if (v === null || v === undefined || Number.isNaN(v)) return "–";
    const a = Math.abs(v);
    if (a !== 0 && (a < 0.01 || a >= 1e5)) return v.toExponential(1);
    if (a >= 100 || Number.isInteger(v)) return v.toFixed(0);
    if (a >= 10) return v.toFixed(1);
    return v.toFixed(2).replace(/\.?0+$/, (m) => (m.startsWith(".") ? "" : m));
  }

  // One number of decimals per axis, so 1.5 and 2 print as 1.5 and 2.0, with a true minus sign.
  function tickFmt(ticks, v) {
    let d = 0;
    while (d < 3 && ticks.some((t) => Math.abs(t * 10 ** d - Math.round(t * 10 ** d)) > 1e-9)) d++;
    const s = Math.abs(v).toFixed(d);
    return (v < 0 ? "\u2212" : "") + s;
  }

  // Axis label text with x_y written as a subscript.
  function labelText(t, text) {
    const parts = String(text || "").split(/([A-Za-z])_([A-Za-z0-9]+)/);
    for (let i = 0; i < parts.length; i++) {
      if (i % 3 === 0) { if (parts[i]) t.appendChild(document.createTextNode(parts[i])); }
      else if (i % 3 === 1) { const it = el("tspan", { "font-style": "italic" }, t); it.textContent = parts[i]; }
      else { const sb = el("tspan", { "baseline-shift": "sub", "font-size": "75%" }, t); sb.textContent = parts[i]; }
    }
  }

  // Same for HTML: x_y becomes an italic x with a subscript y.
  function labelHTML(node, text) {
    const parts = String(text || "").split(/([A-Za-z])_([A-Za-z0-9]+)/);
    for (let i = 0; i < parts.length; i++) {
      if (i % 3 === 0) { if (parts[i]) node.appendChild(document.createTextNode(parts[i])); }
      else if (i % 3 === 1) { const e = document.createElement("i"); e.textContent = parts[i]; node.appendChild(e); }
      else { const e = document.createElement("sub"); e.textContent = parts[i]; node.appendChild(e); }
    }
  }

  // opts: {x:{type,min,max,ticks,label,tickFmt}, y:{...}, series:[{name,color,x:[],y:[],lo:[],hi:[],dash,
  //        marker,width,hollowWhere:[bool]}], height, title, ref:{y,label}}
  function lineChart(container, opts) {
    container.innerHTML = "";
    const W = 640, H = opts.height || 340, m = { l: 62, r: 16, t: 14, b: 48 };
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart", role: "img" }, container);
    if (opts.title) el("title", {}, svg).textContent = opts.title;
    const sx = scale(opts.x.type, opts.x.min, opts.x.max, m.l, W - m.r);
    const sy = scale(opts.y.type, opts.y.min, opts.y.max, H - m.b, m.t);
    const g = el("g", { class: "grid" }, svg);
    const tf = (ax, v) => (ax.tickFmt ? ax.tickFmt(v) : tickFmt(ax.ticks || [], v));
    (opts.x.ticks || []).forEach((v) => {
      el("line", { x1: sx(v), x2: sx(v), y1: m.t, y2: H - m.b }, g);
      const t = el("text", { x: sx(v), y: H - m.b + 16, class: "tick", "text-anchor": "middle" }, svg);
      t.textContent = tf(opts.x, v);
    });
    (opts.y.ticks || []).forEach((v) => {
      el("line", { x1: m.l, x2: W - m.r, y1: sy(v), y2: sy(v) }, g);
      const t = el("text", { x: m.l - 6, y: sy(v) + 4, class: "tick", "text-anchor": "end" }, svg);
      t.textContent = tf(opts.y, v);
    });
    el("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, class: "frame" }, svg);
    const xl = el("text", { x: (m.l + W - m.r) / 2, y: H - 8, class: "axlabel", "text-anchor": "middle" }, svg);
    labelText(xl, opts.x.label);
    const yl = el("text", { x: 14, y: (m.t + H - m.b) / 2, class: "axlabel", "text-anchor": "middle",
      transform: `rotate(-90 14 ${(m.t + H - m.b) / 2})` }, svg);
    labelText(yl, opts.y.label);
    const clip = "c" + Math.random().toString(36).slice(2);
    const cp = el("clipPath", { id: clip }, el("defs", {}, svg));
    el("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b }, cp);
    const plot = el("g", { "clip-path": `url(#${clip})` }, svg);

    if (opts.ref) {
      el("line", { x1: m.l, x2: W - m.r, y1: sy(opts.ref.y), y2: sy(opts.ref.y), class: "refline" }, plot);
      if (opts.ref.label) {
        const t = el("text", { x: m.l + 6, y: sy(opts.ref.y) - 5, class: "reflabel", "text-anchor": "start" }, svg);
        t.textContent = opts.ref.label;
      }
    }
    if (opts.band) {
      // shaded band between lo and hi (e.g. a confidence interval)
      const b = opts.band, pts = [];
      b.x.forEach((x, i) => { if (b.lo[i] != null) pts.push([sx(x), sy(b.lo[i])]); });
      for (let i = b.x.length - 1; i >= 0; i--) if (b.hi[i] != null) pts.push([sx(b.x[i]), sy(b.hi[i])]);
      el("polygon", { points: pts.map((p) => p.join(",")).join(" "), fill: b.color, opacity: 0.15 }, plot);
    }
    const pts = [];
    opts.series.forEach((s) => {
      const ok = (i) => s.y[i] !== null && s.y[i] !== undefined && !Number.isNaN(s.y[i]) &&
        (opts.y.type !== "log" || s.y[i] > 0);
      if (s.lo) s.x.forEach((x, i) => {
        if (!ok(i) || s.lo[i] == null) return;
        el("line", { x1: sx(x), x2: sx(x), y1: sy(s.lo[i]), y2: sy(s.hi[i]), stroke: s.color, "stroke-width": 1.4 }, plot);
        [s.lo[i], s.hi[i]].forEach((v) => el("line", { x1: sx(x) - 3, x2: sx(x) + 3, y1: sy(v), y2: sy(v),
          stroke: s.color, "stroke-width": 1.2 }, plot));
      });
      if (!s.noLine) {
        let d = "", pen = false;
        s.x.forEach((x, i) => {
          if (!ok(i)) { pen = false; return; }
          d += (pen ? "L" : "M") + sx(x).toFixed(1) + "," + sy(s.y[i]).toFixed(1);
          pen = true;
        });
        el("path", { d, fill: "none", stroke: s.color, "stroke-width": s.width || 1.8,
          "stroke-dasharray": s.dash || "" }, plot);
      }
      s.x.forEach((x, i) => {
        if (!ok(i)) return;
        const hollow = s.hollowWhere && s.hollowWhere[i];
        const r = s.r || (s.width > 2 ? 3.6 : 3);
        el("circle", { cx: sx(x), cy: sy(s.y[i]), r: hollow ? r + 1.5 : r,
          fill: hollow ? "#0e2244" : s.color, stroke: hollow ? "#ff6b6b" : s.color, "stroke-width": hollow ? 1.5 : 0,
          opacity: s.opacity || 1 }, plot);
        pts.push({ x: sx(x), y: sy(s.y[i]), s, i });
      });
    });
    // hover readout: nearest point
    const tip = el("g", { class: "tip", visibility: "hidden" }, svg);
    const tr = el("rect", { rx: 3, ry: 3 }, tip), tt = el("text", {}, tip);
    const hit = el("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: "transparent" }, svg);
    hit.addEventListener("mousemove", (ev) => {
      const r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * W / r.width, py = (ev.clientY - r.top) * H / r.height;
      let best = null, bd = 900;
      pts.forEach((p) => { const d = (p.x - px) ** 2 + (p.y - py) ** 2; if (d < bd) { bd = d; best = p; } });
      if (!best) { tip.setAttribute("visibility", "hidden"); return; }
      const s = best.s, i = best.i;
      let txt = `${s.name}: ${fmt(s.y[i])} at ${opts.x.short || "x"} = ${fmt(s.x[i])}`;
      if (s.lo && s.lo[i] != null) txt += ` [${fmt(s.lo[i])}, ${fmt(s.hi[i])}]`;
      if (s.note && s.note[i]) txt += ` (${s.note[i]})`;
      tt.textContent = txt;
      const bw = txt.length * 6.3 + 12, bx = Math.min(W - m.r - bw, Math.max(m.l, best.x - bw / 2));
      const by = best.y - 30 < m.t ? best.y + 10 : best.y - 30;
      tr.setAttribute("x", bx); tr.setAttribute("y", by); tr.setAttribute("width", bw); tr.setAttribute("height", 20);
      tt.setAttribute("x", bx + 6); tt.setAttribute("y", by + 14);
      tip.setAttribute("visibility", "visible");
    });
    hit.addEventListener("mouseleave", () => tip.setAttribute("visibility", "hidden"));
    return { svg, sx, sy };
  }

  // cells: [{xi, yi, v, label}], xs/ys labels, color(v) -> css color
  function heatmap(container, opts) {
    container.innerHTML = "";
    const nx = opts.xs.length, ny = opts.ys.length;
    const W = 640, m = { l: 62, r: 16, t: 10, b: 48 }, cw = (W - m.l - m.r) / nx, ch = 46, H = m.t + m.b + ny * ch;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart", role: "img" }, container);
    if (opts.title) el("title", {}, svg).textContent = opts.title;
    opts.cells.forEach((c) => {
      const x = m.l + c.xi * cw, y = m.t + (ny - 1 - c.yi) * ch;
      const r = el("rect", { x, y, width: cw - 1, height: ch - 1, fill: opts.color(c.v) }, svg);
      el("title", {}, r).textContent = c.tip || "";
      const dark = opts.dark && opts.dark(c.v);
      const t = el("text", { x: x + cw / 2, y: y + ch / 2 + (c.sub ? 0 : 4), "text-anchor": "middle", class: dark ? "cell dark" : "cell" }, svg);
      t.textContent = c.label;
      if (c.sub) el("text", { x: x + cw / 2, y: y + ch / 2 + 13, "text-anchor": "middle", class: dark ? "cellsub dark" : "cellsub" }, svg).textContent = c.sub;
    });
    opts.xs.forEach((v, i) => {
      const t = el("text", { x: m.l + (i + 0.5) * cw, y: H - m.b + 16, class: "tick", "text-anchor": "middle" }, svg);
      t.textContent = v;
    });
    opts.ys.forEach((v, i) => {
      const t = el("text", { x: m.l - 6, y: m.t + (ny - 1 - i) * ch + ch / 2 + 4, class: "tick", "text-anchor": "end" }, svg);
      t.textContent = v;
    });
    el("text", { x: (m.l + W - m.r) / 2, y: H - 8, class: "axlabel", "text-anchor": "middle" }, svg).textContent = opts.xlabel;
    el("text", { x: 14, y: m.t + ny * ch / 2, class: "axlabel", "text-anchor": "middle",
      transform: `rotate(-90 14 ${m.t + ny * ch / 2})` }, svg).textContent = opts.ylabel;
    return svg;
  }

  // Table of numbers behind a chart, inside a <details> "Show the numbers".
  function numbersTable(container, head, rows, caption) {
    container.innerHTML = "";
    const det = document.createElement("details");
    det.className = "numbers";
    det.innerHTML = `<summary>Show the numbers</summary>`;
    const tbl = document.createElement("table");
    const sub = (node, txt) => { labelHTML(node, txt); };
    if (caption) sub(tbl.createCaption(), caption);
    const tr = tbl.createTHead().insertRow();
    head.forEach((h) => { const th = document.createElement("th"); sub(th, h); tr.appendChild(th); });
    const tb = tbl.createTBody();
    rows.forEach((r) => { const row = tb.insertRow(); r.forEach((v) => { row.insertCell().textContent = typeof v === "number" ? fmt(v) : v; }); });
    const wrap = document.createElement("div"); wrap.className = "tablewrap"; wrap.appendChild(tbl);
    det.appendChild(wrap);
    container.appendChild(det);
  }

  global.Charts = { lineChart, heatmap, numbersTable, fmt, el };
})(window);
