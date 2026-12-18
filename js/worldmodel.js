// World model of the letter, ported from sim/worldmodel.py and sim/params.py.
// Walker Star geometry, link budget with log-normal shadowing, Eqs. (1)-(2), and the two-state blockage chain.
// It runs in the browser for the forecast explorer; the energy results on the page come from the Python simulator.
(function (global) {
  "use strict";
  const RE = 6378.137, MU = 398600.4418, OMEGA_E = 7.2921159e-5;

  // Baseline parameters (sim/params.py)
  const BASE = {
    N: 96, h: 600, incl: 87, F: 1, epsMin: 10,
    fMHz: 915, ptx: 20, gt: 0, gr: 3, lmisc: 3, sens: -136, sigma: 4, beaconExtra: 3,
    dt: 15, tb: 30,
    pBlock: 0.3, tBlock: 300,
    qVis: 0.02, maxWindowSlots: 80,
  };

  // Seeded PRNG (mulberry32), so a geometry can be redrawn and shared.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Complementary error function (Numerical Recipes erfcc, relative error < 1.2e-7).
  function erfc(x) {
    const z = Math.abs(x), t = 1 / (1 + 0.5 * z);
    const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
      t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  }

  function cosEta(p) {
    const e = p.epsMin * Math.PI / 180, rs = RE + p.h;
    return Math.cos(Math.acos(RE * Math.cos(e) / rs) - e);
  }

  // Mean margin gamma, uplink success p(eps) and beacon success beta(eps) as functions of cos(psi),
  // psi the Earth-central angle between terminal and sub-satellite point.
  function link(p, c) {
    const rs = RE + p.h;
    const d = Math.sqrt(RE * RE + rs * rs - 2 * RE * rs * c);
    const fspl = 20 * Math.log10(d) + 20 * Math.log10(p.fMHz) + 32.44;
    const margin = p.ptx + p.gt + p.gr - p.lmisc - fspl - p.sens;
    const ps = 0.5 * erfc(-margin / (p.sigma * Math.SQRT2));
    const pb = 0.5 * erfc(-(margin + p.beaconExtra) / (p.sigma * Math.SQRT2));
    const elev = Math.asin(Math.max(-1, Math.min(1, (rs * c - RE) / d))) * 180 / Math.PI;
    return { margin, ps, pb, elev, d };
  }

  // Walker Star N/P/1: P is the divisor of N closest to sqrt(N), planes spread over 180 degrees, random epoch.
  function walkerStar(p, rand) {
    const N = p.N;
    const divs = [];
    for (let d = 1; d <= N; d++) if (N % d === 0) divs.push(d);
    let P = divs.reduce((b, d) => {
      const kb = Math.abs(b - Math.sqrt(N)), kd = Math.abs(d - Math.sqrt(N));
      return kd < kb || (kd === kb && d > b) ? d : b;
    });
    if (P === 1 && N > 1) P = N;
    const S = N / P, raan = new Float64Array(N), u0 = new Float64Array(N);
    const phase0 = rand() * 2 * Math.PI, raan0 = rand() * 2 * Math.PI;
    for (let k = 0; k < P; k++) for (let m = 0; m < S; m++) {
      const j = k * S + m;
      raan[j] = raan0 + k * Math.PI / P;
      u0[j] = phase0 + 2 * Math.PI * m / S + 2 * Math.PI * p.F * k / N;
    }
    return { raan, u0, P, S };
  }

  // ECEF unit vector of satellite j at time t [s].
  function satUnit(p, geo, j, t, out) {
    const a = RE + p.h, n = Math.sqrt(MU / (a * a * a)), inc = p.incl * Math.PI / 180;
    const u = geo.u0[j] + n * t, cu = Math.cos(u), su = Math.sin(u);
    const cr = Math.cos(geo.raan[j]), sr = Math.sin(geo.raan[j]), ci = Math.cos(inc), si = Math.sin(inc);
    const x = cr * cu - sr * su * ci, y = sr * cu + cr * su * ci, z = su * si;
    const th = OMEGA_E * t, ct = Math.cos(th), st = Math.sin(th);
    out[0] = ct * x + st * y; out[1] = -st * x + ct * y; out[2] = z;
    return out;
  }

  function groundUnit(latDeg, lonDeg) {
    const la = latDeg * Math.PI / 180, lo = lonDeg * Math.PI / 180;
    return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
  }

  // Two-state Markov blockage chain sampled per slot (1 = clear), stationary start.
  function blockage(p, T, rand) {
    const out = new Uint8Array(T);
    if (p.pBlock <= 0) { out.fill(1); return out; }
    const pb = Math.min(p.pBlock, 0.999);
    const a = Math.min(p.dt / p.tBlock, 1), g = Math.min(a * pb / (1 - pb), 1);
    let s = rand() < pb;
    for (let t = 0; t < T; t++) {
      out[t] = s ? 0 : 1;
      const u = rand();
      s = s ? u >= a : u < g;
    }
    return out;
  }

  // Forecast of a static terminal over `hours`: q(t) (Eq. (1) with chi = 1), b(t) (Eq. (2), any beacon,
  // theta = 0), the number of visible satellites, and the contact windows (runs where q >= q_vis, cut every 20 min).
  function forecast(p, latDeg, lonDeg, hours, seed) {
    const rand = rng(seed);
    const geo = walkerStar(p, rand);
    const T = Math.round(hours * 3600 / p.dt);
    const g = groundUnit(latDeg, lonDeg), ce = cosEta(p);
    const q = new Float32Array(T), b = new Float32Array(T), nvis = new Uint16Array(T);
    const bexp = p.dt / p.tb, s = [0, 0, 0];
    // link tables on a cos(psi) grid, as in link_luts()
    const L = 2048, ps = new Float64Array(L), pbt = new Float64Array(L), scale = (L - 1) / (1 - ce);
    for (let k = 0; k < L; k++) { const r = link(p, ce + k / scale); ps[k] = r.ps; pbt[k] = r.pb; }
    for (let t = 0; t < T; t++) {
      let lq = 1, lb = 1, nv = 0;
      for (let j = 0; j < p.N; j++) {
        satUnit(p, geo, j, t * p.dt, s);
        const c = g[0] * s[0] + g[1] * s[1] + g[2] * s[2];
        if (c >= ce) {
          const k = Math.min(L - 1, Math.floor((c - ce) * scale));
          lq *= 1 - ps[k]; lb *= 1 - pbt[k]; nv++;
        }
      }
      q[t] = 1 - lq; b[t] = 1 - Math.pow(lb, bexp); nvis[t] = nv;
    }
    const chi = blockage(p, T, rand);
    // windows: runs of q >= q_vis, split every maxWindowSlots slots (20 min)
    const windows = [];
    let t = 0;
    while (t < T) {
      if (q[t] >= p.qVis) {
        let e = t;
        while (e < T && q[e] >= p.qVis && e - t < p.maxWindowSlots) e++;
        let pk = t;
        for (let i = t; i < e; i++) if (q[i] > q[pk]) pk = i;
        windows.push({ start: t, end: e, peak: pk, qPeak: q[pk] });
        t = e;
      } else t++;
    }
    return { p, geo, T, q, b, nvis, chi, windows, g, seed };
  }

  // Azimuth/elevation of every visible satellite at slot t, for the sky plot.
  function skyAt(fc, t) {
    const p = fc.p, g = fc.g, ce = cosEta(p), s = [0, 0, 0], out = [];
    const lat = Math.asin(g[2]), lon = Math.atan2(g[1], g[0]);
    const eE = [-Math.sin(lon), Math.cos(lon), 0];
    const eN = [-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat)];
    const rs = RE + p.h;
    for (let j = 0; j < p.N; j++) {
      satUnit(p, fc.geo, j, t * p.dt, s);
      const c = g[0] * s[0] + g[1] * s[1] + g[2] * s[2];
      if (c < ce) continue;
      const r = link(p, c);
      // line of sight from the terminal to the satellite
      const v = [rs * s[0] - RE * g[0], rs * s[1] - RE * g[1], rs * s[2] - RE * g[2]];
      const az = Math.atan2(v[0] * eE[0] + v[1] * eE[1] + v[2] * eE[2], v[0] * eN[0] + v[1] * eN[1] + v[2] * eN[2]);
      out.push({ j, az, elev: r.elev, ps: r.ps, margin: r.margin });
    }
    return out;
  }

  global.WorldModel = { BASE, forecast, skyAt, link, cosEta, rng };
})(window);
