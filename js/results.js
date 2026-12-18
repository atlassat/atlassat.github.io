// Results: re-plots the letter's figures from data/results.json (exported from paper/data by
// website/tools/build_site_data.py), with a hover readout and the numbers behind every chart.
(function () {
  "use strict";
  const C = window.Charts;
  const COL = { blind: "#a7b3c4", detect: "#2fc08f", pass_t: "#cc79a7", gated: "#3aa0e8", agent: "#ff7a1a",
    rules: "#e69f00", noM: "#56b4e9", always: "#d8dee9", hull: "#9fb0c8", nocoord: "#c7d2e3", fixed: "#8a9ab3" };
  const FAM = [["blind", "Blind access"], ["detect", "Beacon-triggered"], ["pass_t", "Pass selection"],
    ["gated", "Gated listening"]];
  const FAMCODE = ["blind", "beacon", "pass selection", "gated"];
  const pow2 = [4, 8, 16, 32, 64, 128, 256, 512, 1024];
  const $ = (id) => document.getElementById(id);

  function legend(box, items) {
    box.innerHTML = items.map(([c, n, dash]) =>
      `<span class="lg"><svg width="22" height="10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" stroke="${c}"
       stroke-width="2.4" ${dash ? `stroke-dasharray="${dash}"` : ""}/></svg>${n}</span>`).join("");
  }

  function ratioTicks(lo, hi) {
    const out = []; for (let v = Math.ceil(lo * 20) / 20; v <= hi + 1e-9; v += 0.05) out.push(+v.toFixed(2)); return out;
  }

  // ---------- energy versus constellation size ----------
  function vsN(D, view, box, lg, nums) {
    const t = D.vsN, N = t.N;
    if (view === "ratio") {
      const lo = Math.min(...t.best_lo) - 0.02, hi = Math.max(...t.best_hi) + 0.02;
      C.lineChart(box, { x: { type: "log", min: 3.4, max: 1250, ticks: pow2, label: "Constellation size N", short: "N" },
        y: { type: "linear", min: lo, max: hi, ticks: ratioTicks(lo, hi), label: "ATLAS energy / best rule at equal latency" },
        ref: { y: 1, label: "break-even" },
        series: [{ name: "ATLAS / best rule", color: COL.agent, width: 2.4, x: N, y: t.best_ratio, lo: t.best_lo, hi: t.best_hi,
          note: t.best_fam.map((f) => `best rule: ${FAMCODE[f] || "?"}`) }],
        title: "Energy of the agent relative to the best tuned rule versus constellation size" });
      legend(lg, [[COL.agent, "ATLAS / best tuned rule, with 95% bootstrap interval"]]);
    } else {
      const series = FAM.map(([k, n]) => ({ name: n, color: COL[k], x: N, y: t[k + "_at"],
        hollowWhere: t[k + "_pdr"].map((p) => p < 0.99) }));
      series.push({ name: "ATLAS", color: COL.agent, width: 2.6, x: N, y: t.agent_E, lo: t.agent_Elo, hi: t.agent_Ehi });
      C.lineChart(box, { x: { type: "log", min: 3.4, max: 1250, ticks: pow2, label: "Constellation size N", short: "N" },
        y: { type: "log", min: 1, max: 90, ticks: [1, 2, 5, 10, 20, 50], label: "Energy per delivered message (E_tx)" },
        series, title: "Energy per delivered message versus constellation size" });
      legend(lg, FAM.map(([k, n]) => [COL[k], n]).concat([[COL.agent, "ATLAS"]]));
    }
    C.numbersTable(nums, ["N", "ATLAS η", "Latency (h)", "Blind", "Beacon", "Pass sel.", "Gated", "ATLAS / best", "95% interval", "Best"],
      N.map((n, i) => [n, t.agent_E[i], t.agent_lat[i], t.blind_at[i], t.detect_at[i], t.pass_t_at[i], t.gated_at[i],
        t.best_ratio[i], `${C.fmt(t.best_lo[i])}–${C.fmt(t.best_hi[i])}`, FAMCODE[t.best_fam[i]] || "–"]),
      "Energy in units of E_tx per delivered message. Rules are read at the agent's mean latency.");
  }

  // ---------- heatmap over (N, p_B) ----------
  function heat(D, box, lg, nums) {
    const t = D.heat;
    const Ns = [...new Set(t.N)].sort((a, b) => a - b), Ps = [...new Set(t.pB)].sort((a, b) => a - b);
    const color = (v) => {
      // diverging: blue below 1 (agent cheaper), red above 1
      const d = Math.max(-1, Math.min(1, (v - 1) / 0.08));
      // dark base for the dark-blue page: equal = panel colour, cheaper = brighter blue, dearer = red
      const mix = (a, b, k) => a.map((x, i) => Math.round(x + (b[i] - x) * k));
      const base = [16, 36, 72], blue = [64, 140, 235], red = [214, 74, 74];
      const c = d < 0 ? mix(base, blue, -d) : mix(base, red, d);
      return `rgb(${c[0]},${c[1]},${c[2]})`;
    };
    const cells = t.N.map((n, i) => ({ xi: Ns.indexOf(n), yi: Ps.indexOf(t.pB[i]), v: t.ratio[i],
      label: (() => { const d = 100 * (t.ratio[i] - 1); return Math.abs(d) < 0.05 ? "0%" : `${d > 0 ? "+" : "−"}${Math.abs(d).toFixed(1)}%`; })(),
      sub: FAMCODE[t.best[i]] || "",
      tip: `N = ${n}, blocked ${Math.round(t.pB[i] * 100)}%: ratio ${t.ratio[i].toFixed(3)} ` +
        `[${t.lo[i].toFixed(3)}, ${t.hi[i].toFixed(3)}], best rule ${FAMCODE[t.best[i]]}` }));
    C.heatmap(box, { dark: () => true, xs: Ns, ys: Ps.map((p) => `${Math.round(p * 100)}%`), cells, color,
      xlabel: "Constellation size N", ylabel: "Time blocked", title: "ATLAS energy over the best rule across size and blockage" });
    lg.innerHTML = `<span class="lg"><span class="sw" style="background:${color(0.93)}"></span>ATLAS cheaper</span>
      <span class="lg"><span class="sw" style="background:${color(1)}"></span>equal</span>
      <span class="lg"><span class="sw" style="background:${color(1.06)}"></span>ATLAS dearer</span>
      <span class="lg">Each cell: energy change of ATLAS against the best tuned rule, which is named below the number (blind access, beacon-triggered access, pass selection or gated listening)</span>`;
    C.numbersTable(nums, ["N", "Blocked", "ATLAS / best", "95% interval", "Best rule", "ATLAS η", "Latency (h)"],
      t.N.map((n, i) => [n, `${Math.round(t.pB[i] * 100)}%`, t.ratio[i], `${C.fmt(t.lo[i])}–${C.fmt(t.hi[i])}`,
        FAMCODE[t.best[i]] || "–", t.agent[i], t.agent_lat[i]]));
  }

  // ---------- terminal speed ----------
  function vsv(D, view, box, lg, nums) {
    const t = D.vsv, v = t.v.map((x) => Math.max(x, 15));
    const ticks = [15, 30, 60, 120, 240, 480, 960];
    const tf = (x) => (x === 15 ? "0" : String(x));
    if (view === "ratio") {
      const lo = Math.min(...t.best_lo) - 0.03, hi = Math.max(...t.best_hi) + 0.03;
      C.lineChart(box, { x: { type: "log", min: 12, max: 1100, ticks, tickFmt: tf, label: "Maximum terminal speed (km/h)", short: "v" },
        y: { type: "linear", min: lo, max: hi, ticks: ratioTicks(lo, hi).filter((_, i) => i % 2 === 0), label: "ATLAS energy / best rule" },
        ref: { y: 1, label: "break-even" },
        series: [{ name: "ATLAS / best rule", color: COL.agent, width: 2.4, x: v, y: t.best_ratio, lo: t.best_lo, hi: t.best_hi }],
        title: "Energy of the agent relative to the best rule versus terminal speed" });
      legend(lg, [[COL.agent, "ATLAS / best tuned rule, 95% interval"]]);
    } else {
      const series = FAM.map(([k, n]) => ({ name: n, color: COL[k], x: v, y: t[k + "_at"], hollowWhere: t[k + "_pdr"].map((p) => p < 0.99) }));
      series.push({ name: "ATLAS", color: COL.agent, width: 2.6, x: v, y: t.agent_E, lo: t.agent_Elo, hi: t.agent_Ehi });
      series.push({ name: "ATLAS-noM (no motion model)", color: COL.noM, dash: "2 3", x: v, y: t.agent_noM_E });
      C.lineChart(box, { x: { type: "log", min: 12, max: 1100, ticks, tickFmt: tf, label: "Maximum terminal speed (km/h)", short: "v" },
        y: { type: "log", min: 1, max: 30, ticks: [1, 2, 5, 10, 20], label: "Energy per delivered message (E_tx)" },
        series, title: "Energy versus maximum terminal speed" });
      legend(lg, FAM.map(([k, n]) => [COL[k], n]).concat([[COL.agent, "ATLAS"], [COL.noM, "ATLAS-noM (no motion model)", "2 3"]]));
    }
    C.numbersTable(nums, ["v (km/h)", "ATLAS η", "PDR", "Blind", "Beacon", "Pass sel.", "Gated", "ATLAS / best", "ATLAS-noM η", "its PDR"],
      t.v.map((x, i) => [x, t.agent_E[i], t.agent_PDR[i], t.blind_at[i], t.detect_at[i], t.pass_t_at[i], t.gated_at[i],
        t.best_ratio[i], t.agent_noM_E[i], t.agent_noM_PDR[i]]), "N = 12. Hollow markers in the chart: PDR below 99%.");
  }

  // ---------- energy-latency front ----------
  function front(D, n, box, lg, nums) {
    const b = D["mu_bench_N" + n], h = D["mu_hull_N" + n], f = D["mu_front_N" + n];
    const okx = [], oky = [];
    b.lat.forEach((l, i) => { if (b.ok[i]) { okx.push(l); oky.push(b.E[i]); } });
    const ord = h.lat.map((l, i) => [l, h.E[i]]).sort((a, c) => a[0] - c[0]);
    const xmax = Math.ceil(2 * Math.max(...f.lat, ...okx.filter((x) => x < 8)) * 1.05) / 2;
    const xmin = Math.max(0, Math.floor(2 * Math.min(...f.lat, ...ord.map((p) => p[0])) * 0.95) / 2);
    const xt = []; for (let v = xmin; v <= xmax + 1e-9; v += 0.5) xt.push(v);
    C.lineChart(box, { x: { type: "linear", min: xmin, max: xmax, ticks: xt,
      label: "Mean latency (h)", short: "latency" },
      y: { type: "log", min: 1, max: 60, ticks: [1, 2, 5, 10, 20, 50], label: "Energy per delivered message (E_tx)" },
      series: [
        { name: "Rule setting", color: "#7f8fa8", noLine: true, r: 2.4, opacity: 0.7, x: okx, y: oky },
        { name: "Best rules (lower hull)", color: COL.hull, dash: "3 3", width: 1.6, x: ord.map((p) => p[0]), y: ord.map((p) => p[1]), r: 0.01 },
        { name: "ATLAS-rules (rules only)", color: COL.rules, dash: "6 3", x: f.rlat, y: f.rE, note: f.mu.map((m) => `μ = ${m}`) },
        { name: "ATLAS", color: COL.agent, width: 2.6, x: f.lat, y: f.E, note: f.mu.map((m) => `μ = ${m}`) },
      ], title: `Energy-latency trade-off at N = ${n}` });
    legend(lg, [["#7f8fa8", "Tuned rule settings (PDR ≥ 99%)"], [COL.hull, "Their lower hull", "3 3"],
      [COL.rules, "ATLAS-rules (rules only)", "6 3"], [COL.agent, "ATLAS, rules and plans"]]);
    C.numbersTable(nums, ["μ (E_tx/h)", "ATLAS η", "Latency (h)", "PDR", "ATLAS / best", "95% interval", "ATLAS-rules η", "its latency"],
      f.mu.map((m, i) => [m, f.E[i], f.lat[i], f.PDR[i], f.vsbest[i], `${C.fmt(f.vsbest_lo[i])}–${C.fmt(f.vsbest_hi[i])}`, f.rE[i], f.rlat[i]]),
      `N = ${n}. The delay price μ moves the agent along its front.`);
  }

  // ---------- offered load ----------
  function load(D, box, lg, nums) {
    const t = D.load;
    const series = FAM.map(([k, n]) => ({ name: n, color: COL[k], x: t.rate, y: t[k + "_at"], hollowWhere: t[k + "_pdr"].map((p) => p < 0.99) }));
    series.push({ name: "ATLAS", color: COL.agent, width: 2.6, x: t.rate, y: t.agent_E, lo: t.agent_Elo, hi: t.agent_Ehi });
    series.push({ name: "ATLAS-noC (no contention model)", color: COL.nocoord, dash: "5 3", x: t.rate, y: t.nocoord_E,
      hollowWhere: t.nocoord_PDR.map((p) => p < 0.99) });
    C.lineChart(box, { x: { type: "log", min: 8, max: 360, ticks: [10, 20, 50, 100, 200, 300], label: "Offered load (messages per hour in the region)", short: "load" },
      y: { type: "log", min: 1, max: 20, ticks: [1, 2, 5, 10, 20], label: "Energy per delivered message (E_tx)" },
      series, title: "Energy versus offered load" });
    legend(lg, FAM.map(([k, n]) => [COL[k], n]).concat([[COL.agent, "ATLAS"], [COL.nocoord, "ATLAS-noC (no contention model)", "5 3"]]));
    C.numbersTable(nums, ["Load (msg/h)", "Terminals", "ATLAS η", "PDR", "Collisions", "ATLAS-noC η", "its PDR", "Best rule", "ATLAS / best"],
      t.rate.map((r, i) => [r, t.K[i], t.agent_E[i], t.agent_PDR[i], t.agent_col[i], t.nocoord_E[i], t.nocoord_PDR[i],
        FAMCODE[t.best_fam[i]] || "–", t.best_ratio[i]]), "Hollow markers in the chart: PDR below 99%.");
  }

  // ---------- ablations ----------
  function ablations(D, box, lg, nums) {
    const t = D.vsN, N = t.N;
    const pct = (a) => a.map((v) => (v == null ? null : 100 * (v - 1)));
    C.lineChart(box, { x: { type: "log", min: 3.4, max: 1250, ticks: pow2, label: "Constellation size N", short: "N" },
      y: { type: "linear", min: -6, max: 8, ticks: [-6, -4, -2, 0, 2, 4, 6, 8], label: "Energy change against full ATLAS (%)" },
      ref: { y: 0, label: "full ATLAS" },
      series: [
        { name: "ATLAS-rules (no plans)", color: COL.rules, dash: "6 3", x: N, y: pct(t.agent_rules_vsagent) },
        { name: "Always ship the plan", color: COL.always, dash: "2 2", x: N, y: pct(t.agent_always_vsagent) },
        { name: "ATLAS-noM", color: COL.noM, dash: "2 3", x: N, y: pct(t.agent_noM_vsagent) },
      ], title: "Energy of the ablated agents relative to the full agent" });
    legend(lg, [[COL.rules, "ATLAS-rules", "6 3"], [COL.always, "Always ship the plan", "2 2"], [COL.noM, "ATLAS-noM", "2 3"]]);
    C.numbersTable(nums, ["N", "ATLAS-rules", "Always plan", "ATLAS-noM"],
      N.map((n, i) => [n, ...[t.agent_rules_vsagent[i], t.agent_always_vsagent[i], t.agent_noM_vsagent[i]]
        .map((v) => (v == null ? "–" : `${v >= 1 ? "+" : ""}${(100 * (v - 1)).toFixed(1)}%`))]),
      "Energy of each ablation over the full agent. Latencies differ slightly, see the letter for the equal-latency reading.");
  }


  // ---------- delivery deadline ----------
  function deadline(D, view, box, lg, nums) {
    const sets = [[4, "#3aa0e8"], [12, "#ff7a1a"], [24, "#2fc08f"]].map(([n, c]) => ({ n, c, t: D["dl_N" + n] }));
    const ticks = [2, 3, 4, 6, 12, 24];
    if (view === "share") {
      C.lineChart(box, { x: { type: "log", min: 1.8, max: 27, ticks, label: "Delivery deadline T_d (h)", short: "T_d" },
        y: { type: "linear", min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], label: "Share of contacts with a plan" },
        series: sets.map((s) => ({ name: `N = ${s.n}`, color: s.c, x: s.t.Td, y: s.t.full })),
        title: "Share of contacts at which the agent ships a plan versus the deadline" });
    } else {
      C.lineChart(box, { x: { type: "log", min: 1.8, max: 27, ticks, label: "Delivery deadline T_d (h)", short: "T_d" },
        y: { type: "linear", min: 0.82, max: 1.06, ticks: [0.85, 0.9, 0.95, 1, 1.05], label: "ATLAS energy / best rule at equal latency" },
        ref: { y: 1, label: "break-even" },
        series: sets.map((s) => ({ name: `N = ${s.n}`, color: s.c, width: 2.2, x: s.t.Td, y: s.t.ratio, lo: s.t.lo, hi: s.t.hi,
          note: s.t.pdr.map((p) => `agent PDR ${(100 * p).toFixed(1)}%`) })),
        title: "Energy of the agent relative to the best rule versus the delivery deadline" });
    }
    legend(lg, sets.map((s) => [s.c, `N = ${s.n}`]));
    const rows = [];
    sets.forEach((s) => s.t.Td.forEach((td, i) => rows.push([s.n, td, s.t.ratio[i] == null ? "no reliable rule" : s.t.ratio[i],
      s.t.lo[i] == null ? "–" : `${C.fmt(s.t.lo[i])}–${C.fmt(s.t.hi[i])}`, `${(100 * s.t.pdr[i]).toFixed(1)}%`,
      s.t.full[i], s.t.agentE[i], s.t.agentlat[i], s.t.bestE[i] == null ? "–" : s.t.bestE[i]])));
    C.numbersTable(nums, ["N", "T_d (h)", "ATLAS / best", "95% interval", "ATLAS PDR", "Plan share", "ATLAS η", "Latency (h)", "Best rule η"],
      rows, "Missing ratios: no rule family delivers 99% of the messages within the deadline.");
  }

  // ---------- wiring ----------
  function toggles(group, cb) {
    const btns = document.querySelectorAll(`[data-group="${group}"]`);
    btns.forEach((b) => b.addEventListener("click", () => {
      btns.forEach((x) => x.setAttribute("aria-pressed", x === b)); cb(b.dataset.value);
    }));
  }

  function tabs() {
    const list = document.querySelector('[role="tablist"]');
    if (!list) return;
    const tabsEls = [...list.querySelectorAll('[role="tab"]')];
    const select = (tab) => {
      tabsEls.forEach((t) => {
        const on = t === tab; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
    };
    tabsEls.forEach((t, i) => {
      t.addEventListener("click", () => select(t));
      t.addEventListener("keydown", (e) => {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (d) { const n = tabsEls[(i + d + tabsEls.length) % tabsEls.length]; select(n); n.focus(); }
      });
    });
  }

  fetch("data/results.json").then((r) => r.json()).then((D) => {
    const has = (id) => document.getElementById(id);
    if (has("r-vsN")) { vsN(D, "energy", $("r-vsN"), $("r-vsN-lg"), $("r-vsN-num"));
      toggles("vsN", (v) => vsN(D, v, $("r-vsN"), $("r-vsN-lg"), $("r-vsN-num"))); }
    if (has("t-heat")) heat(D, $("t-heat"), $("t-heat-lg"), $("t-heat-num"));
    if (has("t-front")) { front(D, 4, $("t-front"), $("t-front-lg"), $("t-front-num"));
      toggles("front", (v) => front(D, +v, $("t-front"), $("t-front-lg"), $("t-front-num"))); }
    if (has("t-vsv")) { vsv(D, "energy", $("t-vsv"), $("t-vsv-lg"), $("t-vsv-num"));
      toggles("vsv", (v) => vsv(D, v, $("t-vsv"), $("t-vsv-lg"), $("t-vsv-num"))); }
    if (has("t-load")) load(D, $("t-load"), $("t-load-lg"), $("t-load-num"));
    if (has("t-dl")) { deadline(D, "ratio", $("t-dl"), $("t-dl-lg"), $("t-dl-num"));
      toggles("dl", (v) => deadline(D, v, $("t-dl"), $("t-dl-lg"), $("t-dl-num"))); }
    if (has("t-abl")) ablations(D, $("t-abl"), $("t-abl-lg"), $("t-abl-num"));
  }).catch((e) => {
    document.querySelectorAll(".chartbox").forEach((b) => { b.textContent = "The result data could not be loaded (" + e.message + ")."; });
  });
  tabs();

  // copy buttons
  document.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", () => {
    const src = document.getElementById(b.dataset.copy).innerText;
    navigator.clipboard.writeText(src).then(() => { b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1500); });
  }));
})();
