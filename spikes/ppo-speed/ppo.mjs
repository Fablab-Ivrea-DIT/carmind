// Throwaway feasibility spike: PPO in dependency-free JS, single thread.
// usage: node ppo.mjs <circle|wiggly> <hidden> <seed> <maxSeconds> [lr] [check]
const [, , trackName = 'circle', hiddenArg = '32', seedArg = '1', maxS = '120', lrArg = '0.0003', mode = ''] = process.argv;
const H = +hiddenArg, LR = +lrArg;
let s = (+seedArg * 2654435761) >>> 0;
const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

// ---- track: closed centreline, half width 6 m, 16 gates
const N = 256, HW = 6, GATES = 16;
const px = new Float64Array(N), py = new Float64Array(N);
for (let i = 0; i < N; i++) {
  const a = i / N * 2 * Math.PI;
  const r = trackName === 'circle' ? 50 : 60 + 14 * Math.sin(3 * a) + 7 * Math.sin(5 * a + 1);
  px[i] = r * Math.cos(a); py[i] = r * Math.sin(a);
}
const near = (x, y, hint) => { // nearest centreline point, local search
  let b = hint, bd = 1e9;
  for (let k = -6; k <= 6; k++) { const i = (hint + k + N) % N, d = (px[i] - x) ** 2 + (py[i] - y) ** 2; if (d < bd) { bd = d; b = i; } }
  return b;
};
const off = (x, y, i) => (px[i] - x) ** 2 + (py[i] - y) ** 2 > HW * HW;

// ---- cars
const RAYS = [-1.2, -0.6, -0.25, 0, 0.25, 0.6, 1.2], OBS = 1 + 6 + RAYS.length, ACT = 2, DT = 0.05, MAXT = 1200;
const newCar = (atStart) => {
  const i = atStart ? 0 : (rnd() * N) | 0, j = (i + 1) % N;
  return { x: px[i], y: py[i], h: Math.atan2(py[j] - py[i], px[j] - px[i]), v: 0, i, gate: (Math.floor(i / (N / GATES)) + 1) % GATES, passed: 0, t: 0 };
};
const gateIdx = g => (g % GATES) * (N / GATES);
function observe(c, o, p) {
  o[p++] = c.v / 30;
  for (let k = 0; k < 2; k++) {
    const gi = gateIdx(c.gate + k), dx = px[gi] - c.x, dy = py[gi] - c.y, a = Math.atan2(dy, dx) - c.h;
    o[p++] = Math.hypot(dx, dy) / 40; o[p++] = Math.sin(a); o[p++] = Math.cos(a);
  }
  for (const r of RAYS) {
    const cx = Math.cos(c.h + r), cy = Math.sin(c.h + r);
    let d = 0, i = c.i;
    while (d < 40) { d += 2; i = near(c.x + cx * d, c.y + cy * d, i); if (off(c.x + cx * d, c.y + cy * d, i)) break; }
    o[p++] = d / 40;
  }
}
function stepCar(c, a0, a1) { // returns [reward, done, crashed]
  const st = Math.max(-1, Math.min(1, a0)), th = Math.max(-1, Math.min(1, a1));
  const g0 = gateIdx(c.gate), d0 = Math.hypot(px[g0] - c.x, py[g0] - c.y);
  c.v = Math.max(0, Math.min(30, c.v + (th > 0 ? 12 * th : 20 * th) * DT));
  const maxYaw = c.v > 0.1 ? Math.min(c.v / 5, 14 / c.v) : 0; // grip limit: must brake for corners
  c.h += st * maxYaw * DT; c.x += Math.cos(c.h) * c.v * DT; c.y += Math.sin(c.h) * c.v * DT; c.t++;
  c.i = near(c.x, c.y, c.i);
  const d1 = Math.hypot(px[g0] - c.x, py[g0] - c.y);
  let r = (d0 - d1) * 0.1 - 0.01;
  if (off(c.x, c.y, c.i)) return [r - 2, true, true];
  if (((c.i - g0 + N) % N) < N / 4) { c.gate = (c.gate + 1) % GATES; c.passed++; r += 0.5; }
  return [r, c.t >= MAXT, false];
}

// ---- MLP with manual backprop + Adam
class Net {
  constructor(sz, outScale) {
    this.sz = sz; this.L = sz.length - 1; this.W = []; this.G = []; this.M = []; this.V = []; this.t = 0;
    for (let l = 0; l < this.L; l++) {
      const n = sz[l], m = sz[l + 1], w = new Float32Array((n + 1) * m), sc = (l === this.L - 1 ? outScale : 1) / Math.sqrt(n);
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) w[j * (n + 1) + i] = gauss() * sc;
      this.W.push(w); this.G.push(new Float32Array(w.length)); this.M.push(new Float32Array(w.length)); this.V.push(new Float32Array(w.length));
    }
    this.A = sz.map(n => new Float32Array(n)); this.D = sz.map(n => new Float32Array(n));
  }
  fwd(x, o) {
    const A = this.A; for (let i = 0; i < this.sz[0]; i++) A[0][i] = x[o + i];
    for (let l = 0; l < this.L; l++) {
      const n = this.sz[l], m = this.sz[l + 1], w = this.W[l], a = A[l], b = A[l + 1];
      for (let j = 0, p = 0; j < m; j++) { let z = 0; for (let i = 0; i < n; i++) z += w[p++] * a[i]; z += w[p++]; b[j] = l < this.L - 1 ? Math.tanh(z) : z; }
    }
    return A[this.L];
  }
  back() {
    for (let l = this.L - 1; l >= 0; l--) {
      const n = this.sz[l], m = this.sz[l + 1], w = this.W[l], g = this.G[l], a = this.A[l], d = this.D[l + 1], e = this.D[l]; e.fill(0);
      for (let j = 0, p = 0; j < m; j++) { const dj = d[j]; for (let i = 0; i < n; i++, p++) { g[p] += dj * a[i]; e[i] += dj * w[p]; } g[p++] += dj; }
      if (l > 0) for (let i = 0; i < n; i++) e[i] *= 1 - a[i] * a[i];
    }
  }
  norm2() { let q = 0; for (const g of this.G) for (const v of g) q += v * v; return q; }
  adam(lr, k) {
    this.t++; const c1 = 1 - 0.9 ** this.t, c2 = 1 - 0.999 ** this.t;
    for (let l = 0; l < this.L; l++) {
      const w = this.W[l], g = this.G[l], M = this.M[l], V = this.V[l];
      for (let i = 0; i < w.length; i++) { const q = g[i] * k; M[i] = 0.9 * M[i] + 0.1 * q; V[i] = 0.999 * V[i] + 0.001 * q * q; w[i] -= lr * (M[i] / c1) / (Math.sqrt(V[i] / c2) + 1e-5); g[i] = 0; }
    }
  }
}
const pi = new Net([OBS, H, H, ACT], 0.01), vf = new Net([OBS, H, H, 1], 1);
const ls = [-0.5, -0.5], lsG = [0, 0], lsM = [0, 0], lsV = [0, 0];

if (mode === 'check') { // finite-difference gradient check
  const x = Float32Array.from({ length: OBS }, gauss), f = () => { const o = pi.fwd(x, 0); return 0.5 * (o[0] * o[0] + o[1] * o[1]); };
  pi.W[2].forEach((_, i) => { pi.W[2][i] = gauss() * 0.3; });
  const o = pi.fwd(x, 0); pi.D[3][0] = o[0]; pi.D[3][1] = o[1]; pi.back();
  let worst = 0, biggest = 0;
  for (let l = 0; l < 3; l++) for (let k = 0; k < 20; k++) {
    const i = (rnd() * pi.W[l].length) | 0, w = pi.W[l][i], e = 1e-2;
    pi.W[l][i] = w + e; const a = f(); pi.W[l][i] = w - e; const b = f(); pi.W[l][i] = w;
    worst = Math.max(worst, Math.abs((a - b) / (2 * e) - pi.G[l][i])); biggest = Math.max(biggest, Math.abs(pi.G[l][i]));
  }
  console.log('gradient check: worst abs error', worst.toExponential(2), 'largest gradient', biggest.toExponential(2)); process.exit(0);
}

// ---- PPO
const CARS = 64, T = 128, B = CARS * T, MB = 512, EP = 6, GAM = 0.99, LAM = 0.95, CLIP = 0.2, ENT = 0.003;
const O = new Float32Array(B * OBS), Ac = new Float32Array(B * ACT), LP = new Float32Array(B), R = new Float32Array(B), Dn = new Uint8Array(B), Va = new Float32Array(B), Ad = new Float32Array(B), Re = new Float32Array(B), idx = Uint32Array.from({ length: B }, (_, i) => i);
const cars = Array.from({ length: CARS }, () => newCar(false)), tmp = new Float32Array(OBS);
function evaluate() { // one noiseless car from the start line: seconds for a standing-start lap, or null
  const c = newCar(true);
  for (let t = 0; t < MAXT; t++) { observe(c, tmp, 0); const m = pi.fwd(tmp, 0), [, d, crash] = stepCar(c, m[0], m[1]); if (crash) return null; if (c.passed >= GATES) return c.t * DT; if (d) return null; }
  return null;
}

const t0 = performance.now(), timeline = [];
let steps = 0, simMs = 0, learnMs = 0, first = null, best = null, laps = 0, it = 0;
while ((performance.now() - t0) / 1000 < +maxS) {
  let a = performance.now();
  for (let t = 0; t < T; t++) for (let c = 0; c < CARS; c++) {
    const k = t * CARS + c, car = cars[c]; observe(car, O, k * OBS);
    const m = pi.fwd(O, k * OBS); let lp = 0;
    for (let j = 0; j < ACT; j++) { const z = gauss(); Ac[k * ACT + j] = m[j] + z * Math.exp(ls[j]); lp += -0.5 * z * z - ls[j]; }
    LP[k] = lp; Va[k] = vf.fwd(O, k * OBS)[0];
    const [r, d, crash] = stepCar(car, Ac[k * ACT], Ac[k * ACT + 1]); R[k] = r;
    if (d && !crash) { observe(car, tmp, 0); R[k] += GAM * vf.fwd(tmp, 0)[0]; }
    Dn[k] = d ? 1 : 0; if (d) cars[c] = newCar(false);
  }
  for (let c = 0; c < CARS; c++) {
    observe(cars[c], tmp, 0); let nv = vf.fwd(tmp, 0)[0], g = 0;
    for (let t = T - 1; t >= 0; t--) { const k = t * CARS + c, nd = 1 - Dn[k], dl = R[k] + GAM * nv * nd - Va[k]; g = dl + GAM * LAM * nd * g; Ad[k] = g; Re[k] = g + Va[k]; nv = Va[k]; }
  }
  steps += B; simMs += performance.now() - a; a = performance.now();
  for (let e = 0; e < EP; e++) {
    for (let i = B - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0, q = idx[i]; idx[i] = idx[j]; idx[j] = q; }
    for (let b = 0; b < B; b += MB) {
      let mu = 0, sd = 0;
      for (let i = b; i < b + MB; i++) mu += Ad[idx[i]]; mu /= MB;
      for (let i = b; i < b + MB; i++) sd += (Ad[idx[i]] - mu) ** 2; sd = Math.sqrt(sd / MB) + 1e-8;
      lsG[0] = lsG[1] = 0;
      for (let i = b; i < b + MB; i++) {
        const k = idx[i], adv = (Ad[k] - mu) / sd, m = pi.fwd(O, k * OBS), z = [0, 0]; let lp = 0;
        for (let j = 0; j < ACT; j++) { z[j] = (Ac[k * ACT + j] - m[j]) / Math.exp(ls[j]); lp += -0.5 * z[j] * z[j] - ls[j]; }
        const ratio = Math.exp(lp - LP[k]), clipped = (adv > 0 && ratio > 1 + CLIP) || (adv < 0 && ratio < 1 - CLIP);
        if (!clipped) { const w = -adv * ratio / MB; for (let j = 0; j < ACT; j++) { pi.D[3][j] = w * z[j] / Math.exp(ls[j]); lsG[j] += w * (z[j] * z[j] - 1); } pi.back(); }
        const v = vf.fwd(O, k * OBS)[0]; vf.D[3][0] = (v - Re[k]) / MB; vf.back();
      }
      pi.adam(LR, Math.min(1, 0.5 / (Math.sqrt(pi.norm2()) + 1e-8))); vf.adam(LR * 3, Math.min(1, 0.5 / (Math.sqrt(vf.norm2()) + 1e-8)));
      for (let j = 0; j < ACT; j++) { const g = lsG[j] - ENT; lsM[j] = 0.9 * lsM[j] + 0.1 * g; lsV[j] = 0.999 * lsV[j] + 0.001 * g * g; ls[j] -= LR * (lsM[j] / (1 - 0.9 ** pi.t)) / (Math.sqrt(lsV[j] / (1 - 0.999 ** pi.t)) + 1e-5); }
    }
  }
  learnMs += performance.now() - a; it++;
  const lap = evaluate(), sec = (performance.now() - t0) / 1000;
  if (lap !== null) { laps++; if (first === null) first = { sec: +sec.toFixed(1), steps, lap: +lap.toFixed(2) }; if (best === null || lap < best) best = lap; }
  if (it % 10 === 0) timeline.push(`${sec.toFixed(0)}s:${lap === null ? '-' : lap.toFixed(1)}`);
}
const tot = (performance.now() - t0) / 1000;
console.log(JSON.stringify({ track: trackName, hidden: H, lr: LR, seed: +seedArg, firstLap: first, bestLap: best && +best.toFixed(2), evalsWithLap: `${laps}/${it}`, stepsPerSec: Math.round(steps / tot), simShare: +(simMs / (simMs + learnMs)).toFixed(2), timeline: timeline.join(' ') }));
