/**
 * 3D Spherical Crumpled Paper WebGL2 Engine for SpatialStage.
 *
 * Uses the CRP1 2,583-vertex / 4,916-triangle cloth-simulation keyframes from
 * CrumpledPaperReveal + 4-octave Bowyer-Watson Delaunay procedural crease map +
 * live DOM page snapshot texture (`uImage`) so the ACTUAL page content
 * spherically crumples into a 3D paper wad and unfolds back into the live DOM.
 */

import { loadCrumpleMeshData, type CrumpleMeshData } from "./crumpleMeshData";

export interface CrumpleRenderParams {
  key: string;
  width: number;
  height: number;
  margin: number;
  dpr: number;
  seed: number;
  edge: number;
  dir: -1 | 0 | 1;
  isWhite: boolean;
  rakeAngle: number;
  rakeAmt: number;
  cornerRadius: number;
}

interface CreaseTextureEntry {
  tex: WebGLTexture;
  w: number;
  h: number;
  seed: number;
  ready: boolean;
  used: number;
}

interface CreaseQueueItem {
  key: string;
  w: number;
  h: number;
  job: Generator<void, Uint8Array, void>;
  data: Uint8Array | null;
}

interface ShadowTarget {
  w: number;
  h: number;
  used: number;
  a: { t: WebGLTexture; fb: WebGLFramebuffer };
  b: { t: WebGLTexture; fb: WebGLFramebuffer };
}

interface StageItem {
  vao: WebGLVertexArrayObject;
  maskVao: WebGLVertexArrayObject;
  bPos: WebGLBuffer;
  bNrm: WebGLBuffer;
  bAO: WebGLBuffer;
  tex: WebGLTexture;
  hasImage: number;
  soupPos: Float32Array;
  soupNrm: Float32Array;
  soupAO: Float32Array;
  builtKey: string;
  crumpleAmt: number;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

function hash01(i: number, s: number): number {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 1831565813) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Bowyer-Watson Delaunay Triangulation & 4-Octave Crease Map ----------

function* delaunay(xs: number[], ys: number[]): Generator<void, number[], void> {
  const n = xs.length;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    if (xs[i] < minX) minX = xs[i];
    if (ys[i] < minY) minY = ys[i];
    if (xs[i] > maxX) maxX = xs[i];
    if (ys[i] > maxY) maxY = ys[i];
  }
  const span = Math.max(maxX - minX, maxY - minY, 1e-6);
  const d = span * 20;
  const X = xs.concat([minX - d, minX + d * 2, minX - d]);
  const Y = ys.concat([minY - d, minY - d, minY + d * 2]);
  const TA: number[] = [];
  const TB: number[] = [];
  const TC: number[] = [];
  const TX: number[] = [];
  const TY: number[] = [];
  const TR: number[] = [];
  const alive: number[] = [];
  const G = Math.max(1, Math.round(Math.sqrt(n) / 1.6));
  const cw = (maxX - minX) / G || 1;
  const ch = (maxY - minY) / G || 1;
  const cells: number[][] = Array.from({ length: G * G }, () => []);

  const addTri = (a: number, b: number, c: number) => {
    const ax = X[a],
      ay = Y[a],
      bx = X[b],
      by = Y[b],
      cx = X[c],
      cy = Y[c];
    const dd = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)) || 1e-12;
    const ux =
      ((ax * ax + ay * ay) * (by - cy) +
        (bx * bx + by * by) * (cy - ay) +
        (cx * cx + cy * cy) * (ay - by)) /
      dd;
    const uy =
      ((ax * ax + ay * ay) * (cx - bx) +
        (bx * bx + by * by) * (ax - cx) +
        (cx * cx + cy * cy) * (bx - ax)) /
      dd;
    const r2 = (ax - ux) * (ax - ux) + (ay - uy) * (ay - uy);
    const id = TA.length;
    TA.push(a);
    TB.push(b);
    TC.push(c);
    TX.push(ux);
    TY.push(uy);
    TR.push(r2);
    alive.push(1);
    const r = Math.sqrt(r2);
    const gx0 = Math.max(0, Math.floor((ux - r - minX) / cw));
    const gx1 = Math.min(G - 1, Math.floor((ux + r - minX) / cw));
    const gy0 = Math.max(0, Math.floor((uy - r - minY) / ch));
    const gy1 = Math.min(G - 1, Math.floor((uy + r - minY) / ch));
    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) cells[gy * G + gx].push(id);
    }
  };

  addTri(n, n + 1, n + 2);
  const bad: number[] = [];
  const eu: number[] = [];
  const ev: number[] = [];

  for (let i = 0; i < n; i++) {
    if (i % 64 === 63) yield;
    const px = X[i],
      py = Y[i];
    const gx = Math.min(G - 1, Math.max(0, Math.floor((px - minX) / cw)));
    const gy = Math.min(G - 1, Math.max(0, Math.floor((py - minY) / ch)));
    const cell = cells[gy * G + gx];
    bad.length = 0;
    let k = 0;
    for (let j = 0; j < cell.length; j++) {
      const id = cell[j];
      if (!alive[id]) continue;
      cell[k++] = id;
      const dx = px - TX[id],
        dy = py - TY[id];
      if (dx * dx + dy * dy <= TR[id]) bad.push(id);
    }
    cell.length = k;
    eu.length = 0;
    ev.length = 0;
    for (const id of bad) {
      alive[id] = 0;
      eu.push(TA[id], TB[id], TC[id]);
      ev.push(TB[id], TC[id], TA[id]);
    }
    const m = eu.length;
    for (let e = 0; e < m; e++) {
      const u = eu[e],
        v = ev[e];
      let shared = false;
      for (let f = 0; f < m; f++) {
        if (f !== e && eu[f] === v && ev[f] === u) {
          shared = true;
          break;
        }
      }
      if (!shared) addTri(u, v, i);
    }
  }

  const out: number[] = [];
  for (let id = 0; id < TA.length; id++) {
    if (!alive[id]) continue;
    const a = TA[id],
      b = TB[id],
      c = TC[id];
    if (a < n && b < n && c < n) out.push(a, b, c);
  }
  return out;
}

const STEP = 6000;

function* creaseMapJob(
  w: number,
  h: number,
  seed: number
): Generator<void, Uint8Array, void> {
  const n = w * h;
  let work = 0;
  const GX = new Float32Array(n);
  const GY = new Float32Array(n);
  const FL = new Float32Array(n);
  const CR = new Float32Array(n);
  const rnd = mulberry32(seed);
  const S = Math.max(w, h);
  const px = S / 560;

  const blobs: Array<[number, number, number, number]> = [];
  for (let i = 0; i < 6; i++) {
    blobs.push([rnd() * w, rnd() * h, (0.12 + 0.2 * rnd()) * S, 0.7 + 1.5 * rnd()]);
  }
  const densRaw = (x: number, y: number) => {
    let d = 0.4;
    for (const b of blobs) {
      const dx = x - b[0];
      const dy = y - b[1];
      d += b[3] * Math.exp(-(dx * dx + dy * dy) / (b[2] * b[2]));
    }
    return d;
  };
  let mean = 0;
  for (let i = 0; i < 240; i++) mean += densRaw(rnd() * w, rnd() * h);
  mean /= 240;
  const dens = (x: number, y: number) =>
    densRaw(Math.min(w, Math.max(0, x)), Math.min(h, Math.max(0, y))) / mean;
  let dMax = 1;
  for (let i = 0; i < 240; i++) dMax = Math.max(dMax, dens(rnd() * w, rnd() * h));
  dMax *= 1.25;

  const layer = function* (
    count: number,
    amp: number,
    clustered: boolean,
    lineW: number,
    lineAmt: number,
    crackAmt: number
  ): Generator<void, void, void> {
    const pad = S * 0.12;
    const X0 = -pad;
    const Y0 = -pad;
    const W2 = w + 2 * pad;
    const H2 = h + 2 * pad;
    const spacing = Math.sqrt((W2 * H2) / count);
    const dAt = (x: number, y: number) => (clustered ? dens(x, y) : 1);
    const rf = 0.6 * spacing;
    const cell = rf / Math.sqrt(clustered ? dMax : 1);
    const gw = Math.ceil(W2 / cell) + 1;
    const gh = Math.ceil(H2 / cell) + 1;
    const grid: Array<number[] | undefined> = new Array(gw * gh);
    const xs: number[] = [];
    const ys: number[] = [];
    let tries = 0;
    while (xs.length < count && tries < count * 36) {
      tries++;
      if (tries % 512 === 0) yield;
      const x = X0 + rnd() * W2;
      const y = Y0 + rnd() * H2;
      const d = dAt(x, y);
      if (clustered && rnd() * dMax > d) continue;
      const r = rf / Math.sqrt(d);
      const gx = Math.floor((x - X0) / cell);
      const gy = Math.floor((y - Y0) / cell);
      const R = Math.ceil(r / cell);
      let ok = true;
      for (let yy = Math.max(0, gy - R); ok && yy <= Math.min(gh - 1, gy + R); yy++) {
        for (let xx = Math.max(0, gx - R); xx <= Math.min(gw - 1, gx + R); xx++) {
          const c = grid[yy * gw + xx];
          if (!c) continue;
          for (const j of c) {
            const dx = xs[j] - x;
            const dy = ys[j] - y;
            if (dx * dx + dy * dy < r * r) {
              ok = false;
              break;
            }
          }
          if (!ok) break;
        }
      }
      if (!ok) continue;
      const gi = gy * gw + gx;
      (grid[gi] || (grid[gi] = [])).push(xs.length);
      xs.push(x);
      ys.push(y);
    }
    yield;

    const P = xs.length;
    const zs = new Float32Array(P);
    for (let i = 0; i < P; i++) {
      zs[i] = (rnd() * 2 - 1) * amp * (spacing / Math.sqrt(dAt(xs[i], ys[i])));
    }
    const tri = yield* delaunay(xs, ys);
    yield;

    const T = tri.length / 3;
    const tgx = new Float32Array(T);
    const tgy = new Float32Array(T);
    for (let t = 0; t < T; t++) {
      const a = tri[t * 3],
        b = tri[t * 3 + 1],
        c = tri[t * 3 + 2];
      const x0 = xs[a],
        y0 = ys[a],
        x1 = xs[b],
        y1 = ys[b],
        x2 = xs[c],
        y2 = ys[c];
      const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (Math.abs(det) < 1e-9) continue;
      const dz1 = zs[b] - zs[a];
      const dz2 = zs[c] - zs[a];
      const gx = (dz1 * (y2 - y0) - dz2 * (y1 - y0)) / det;
      const gy = (dz2 * (x1 - x0) - dz1 * (x2 - x0)) / det;
      tgx[t] = gx;
      tgy[t] = gy;

      const ya = Math.min(y0, y1, y2);
      const yb = Math.max(y0, y1, y2);
      const ry0 = Math.max(0, Math.ceil(ya - 0.5));
      const ry1 = Math.min(h - 1, Math.ceil(yb - 0.5) - 1);
      for (let y = ry0; y <= ry1; y++) {
        const py = y + 0.5;
        let xl = Infinity;
        let xr = -Infinity;
        for (let e = 0; e < 3; e++) {
          let pxa = e === 0 ? x0 : e === 1 ? x1 : x2;
          let pya = e === 0 ? y0 : e === 1 ? y1 : y2;
          let pxb = e === 0 ? x1 : e === 1 ? x2 : x0;
          let pyb = e === 0 ? y1 : e === 1 ? y2 : y0;
          if (pya > pyb || (pya === pyb && pxa > pxb)) {
            const tx = pxa,
              ty = pya;
            pxa = pxb;
            pya = pyb;
            pxb = tx;
            pyb = ty;
          }
          if (py < pya || py >= pyb) continue;
          const xe = pxa + ((py - pya) * (pxb - pxa)) / (pyb - pya);
          if (xe < xl) xl = xe;
          if (xe > xr) xr = xe;
        }
        if (!(xr > xl)) continue;
        const rx0 = Math.max(0, Math.ceil(xl - 0.5));
        const rx1 = Math.min(w - 1, Math.ceil(xr - 0.5) - 1);
        work += rx1 - rx0 + 8;
        let idx = y * w + rx0;
        for (let x = rx0; x <= rx1; x++, idx++) {
          GX[idx] += gx;
          GY[idx] += gy;
        }
        if (work > STEP) {
          work = 0;
          yield;
        }
      }
    }

    if (lineAmt <= 0) return;
    yield;

    const edges = new Map<number, number>();
    const lw = lineW * px;
    const cw = Math.max(0.55, lineW * 0.42 * px);
    const kRef = 1.5 * amp;
    for (let t = 0; t < T; t++) {
      for (let k = 0; k < 3; k++) {
        const a = tri[t * 3 + k];
        const b = tri[t * 3 + ((k + 1) % 3)];
        const key = a < b ? a * P + b : b * P + a;
        const other = edges.get(key);
        if (other === undefined) {
          edges.set(key, t * 3 + k);
          continue;
        }
        edges.delete(key);
        const t1 = Math.floor(other / 3);
        const k1 = other % 3;
        const c1 = tri[t1 * 3 + ((k1 + 2) % 3)];
        const ax = xs[a],
          ay = ys[a],
          bx = xs[b],
          by = ys[b];
        if (
          Math.max(ax, bx) < -lw ||
          Math.min(ax, bx) > w + lw ||
          Math.max(ay, by) < -lw ||
          Math.min(ay, by) > h + lw
        ) {
          continue;
        }
        const ex = bx - ax;
        const ey = by - ay;
        const el = Math.hypot(ex, ey);
        if (el < 1e-6) continue;
        let mx = -ey / el;
        let my = ex / el;
        if ((xs[c1] - ax) * mx + (ys[c1] - ay) * my > 0) {
          mx = -mx;
          my = -my;
        }
        const kap = (tgx[t] - tgx[t1]) * mx + (tgy[t] - tgy[t1]) * my;
        const s = Math.min(1.5, Math.abs(kap) / kRef);
        if (s < 0.04) continue;
        const sign = kap < 0 ? 1 : -1;
        const amt = sign * s * lineAmt;
        const crack =
          sign > 0 && crackAmt > 0 && rnd() < 0.45
            ? crackAmt * Math.min(1, Math.max(0, (s - 0.5) * 2))
            : 0;
        const knots = Math.ceil(el / (22 * px)) + 2;
        const kv: number[] = [];
        for (let i = 0; i < knots; i++) kv.push(rnd());
        const il2 = 1 / (el * el);
        const xMajor = Math.abs(ex) >= Math.abs(ey);
        const reach = lw + 1.5;
        const half = reach / (xMajor ? Math.abs(ex) / el : Math.abs(ey) / el);
        const m0 = Math.max(0, Math.floor((xMajor ? Math.min(ax, bx) : Math.min(ay, by)) - reach));
        const m1 = Math.min(
          (xMajor ? w : h) - 1,
          Math.ceil((xMajor ? Math.max(ax, bx) : Math.max(ay, by)) + reach)
        );
        for (let mj = m0; mj <= m1; mj++) {
          const pm = mj + 0.5;
          let tt = xMajor ? (pm - ax) / ex : (pm - ay) / ey;
          tt = tt < 0 ? 0 : tt > 1 ? 1 : tt;
          const mc = xMajor ? ay + ey * tt : ax + ex * tt;
          const n0 = Math.max(0, Math.floor(mc - half));
          const n1 = Math.min((xMajor ? h : w) - 1, Math.ceil(mc + half));
          work += n1 - n0 + 4;
          if (work > STEP) {
            work = 0;
            yield;
          }
          for (let mn = n0; mn <= n1; mn++) {
            const x = xMajor ? mj : mn;
            const y = xMajor ? mn : mj;
            const pxx = x + 0.5;
            const py = y + 0.5;
            let u = ((pxx - ax) * ex + (py - ay) * ey) * il2;
            u = u < 0 ? 0 : u > 1 ? 1 : u;
            const dx = pxx - (ax + ex * u);
            const dy = py - (ay + ey * u);
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist >= lw + 0.5) continue;
            let p = 1 - dist / (lw + 0.5);
            p *= p;
            const i = y * w + x;
            const f = u * (knots - 1);
            const f0 = Math.min(knots - 2, Math.floor(f));
            let ft = f - f0;
            ft = ft * ft * (3 - 2 * ft);
            const v = kv[f0] * (1 - ft) + kv[f0 + 1] * ft;
            const ends = Math.min(1, (Math.min(u, 1 - u) * el) / (7 * px));
            FL[i] += amt * p * (0.4 + 0.6 * v) * (0.35 + 0.65 * ends);
            if (crack > 0 && dist < cw + 1.5) {
              const m = Math.min(1, Math.max(0, (v - 0.3) / 0.45));
              const side = (dx * ey - dy * ex) / el;
              const wob = (kv[(f0 + 1) % knots] - 0.5) * 1.2 * px * Math.sin(ft * 3.1416);
              const dc = Math.abs(side - wob);
              if (dc >= cw + 0.5) continue;
              const c = crack * m * m * (3 - 2 * m) * ends * (1 - dc / (cw + 0.5));
              if (c > CR[i]) CR[i] = c;
            }
          }
        }
      }
    }
  };

  yield;
  yield* layer(16, 0.05, false, 1.7, 0.85, 0.8);
  yield* layer(72, 0.075, false, 1.4, 0.7, 0.5);
  yield* layer(260, 0.09, true, 1.1, 0.32, 0.15);
  yield* layer(720, 0.075, true, 0.9, 0.14, 0);
  yield;

  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    if (i % 8192 === 8191) yield;
    const gx = Math.max(-1, Math.min(1, GX[i] * 2));
    const gy = Math.max(-1, Math.min(1, -GY[i] * 2));
    const fl = Math.max(-1, Math.min(1, FL[i]));
    out[i * 4] = Math.round((gx * 0.5 + 0.5) * 255);
    out[i * 4 + 1] = Math.round((gy * 0.5 + 0.5) * 255);
    out[i * 4 + 2] = Math.round((fl * 0.5 + 0.5) * 255);
    out[i * 4 + 3] = Math.round(Math.min(1, CR[i]) * 255);
  }
  return out;
}

// ---------- WebGL2 Shaders (3D Spherical Cloth Ball Textured with Live DOM Page) ----------

const VS_PAPER = `#version 300 es
in vec3 aPos;
in vec3 aNormal;
in vec2 aRest;
in float aAO;
uniform vec2 uHalf;
uniform float uD;
out vec3 vPos;
out vec3 vNormal;
out vec2 vRest;
out float vAO;
void main() {
  vPos = aPos;
  vNormal = aNormal;
  vRest = aRest;
  vAO = aAO;
  float k = uD / max(0.001, uD - aPos.z);
  vec2 s = aPos.xy * k;
  gl_Position = vec4(s / uHalf, -aPos.z / uD, 1.0);
}`;

const FS_PAPER = `#version 300 es
precision highp float;
in vec3 vPos;
in vec3 vNormal;
in vec2 vRest;
in float vAO;
uniform sampler2D uImage;
uniform sampler2D uCrease;
uniform float uHasImage;
uniform vec3 uPaper;
uniform vec3 uBackPaper;
uniform vec3 uAccent;
uniform vec3 uKey;
uniform vec3 uKeyD;
uniform vec3 uFill;
uniform vec3 uRake;
uniform float uRakeAmt;
uniform float uGloss;
uniform float uGrain;
uniform float uCrumple;
uniform vec3 uEye;
uniform vec2 uSheetPx;
uniform float uRadius;
uniform float uCreaseAmt;
uniform float uFoldAmt;
uniform float uCrack;
uniform float uFade;
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

vec3 toLinear(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }
vec3 toSRGB(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }

float lightAt(vec3 n) {
  return max(dot(n, uKey), 0.0) * 0.78 + max(dot(n, uFill), 0.0) * 0.14 + 0.16 + 0.2 * (n.z * 0.5 + 0.5);
}

void main() {
  vec2 sp = (vRest - 0.5) * uSheetPx;
  float r = min(uRadius, min(uSheetPx.x, uSheetPx.y) * 0.45);
  vec2 q = abs(sp) - (0.5 * uSheetPx - vec2(r));
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  // Preserve outer 1px CSS border inside [0..uSheetPx] before feathering out
  float aa = clamp(1.0 - sd, 0.0, 1.0);
  if (aa <= 0.0) discard;

  vec3 n = normalize(vNormal);
  bool front = gl_FrontFacing;
  if (!front) n = -n;
  vec3 nG = n;

  vec2 cuv = vec2(vRest.x, 1.0 - vRest.y);
  vec4 cm = texture(uCrease, cuv);
  vec2 slope = (cm.rg * 2.0 - 1.0) * 0.5 * uCreaseAmt;
  float fold = (cm.b * 2.0 - 1.0) * uFoldAmt * (front ? 1.0 : -1.0);
  float crack = cm.a * uCrack;

  vec2 pert = -slope;
  vec3 dp1 = dFdx(vPos), dp2 = dFdy(vPos);
  vec2 du1 = dFdx(vRest), du2 = dFdy(vRest);
  vec3 dp2perp = cross(dp2, n), dp1perp = cross(n, dp1);
  vec3 T = dp2perp * du1.x + dp1perp * du2.x;
  vec3 B = dp2perp * du1.y + dp1perp * du2.y;
  float invmax = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  n = normalize(n + (T * pert.x + B * pert.y) * invmax * (front ? 1.0 : -1.0));

  vec2 gp = vRest * uSheetPx * 0.5;
  float grain = (vnoise(gp * 0.55) * 0.6 + vnoise(gp * 1.7 + 17.0) * 0.4) - 0.5;

  vec2 imgUV = vec2(vRest.x, 1.0 - vRest.y);
  vec3 paperLin = toLinear(uPaper);
  vec3 backLin = toLinear(uBackPaper);
  vec3 albedo = paperLin;
  float surfaceAlpha = 1.0;

  if (front) {
    vec4 texel = texture(uImage, clamp(imgUV, 0.0, 1.0));
    vec3 imgLin = toLinear(texel.rgb);
    albedo = mix(paperLin, imgLin, clamp(texel.a * uHasImage, 0.0, 1.0));
    surfaceAlpha = mix(0.95, max(step(0.94, texel.a), texel.a), uHasImage);
    // Preserve crisp 1px architectural card edge rim matching .spatial-paper-sheet border
    float edgeRim = smoothstep(-1.6, -0.45, sd) * (1.0 - smoothstep(-0.05, 0.55, sd));
    albedo = mix(albedo, toLinear(vec3(0.25, 0.23, 0.21)), edgeRim * 0.42 * uHasImage);
    // Subtle worn ridge highlights along the sharpest folds after fold-in begins
    float wht = crack * 0.44 + max(fold, 0.0) * 0.018;
    albedo = mix(albedo, toLinear(uAccent), clamp(wht, 0.0, 0.28) * uHasImage);
  } else {
    vec2 mimg = vec2(1.0 - imgUV.x, imgUV.y);
    vec4 texel = texture(uImage, clamp(mimg, 0.0, 1.0));
    vec3 imgLin = toLinear(texel.rgb);
    albedo = mix(backLin, imgLin * 0.38 + backLin * 0.62, 0.45 * texel.a * uHasImage);
    surfaceAlpha = 0.94;
  }

  albedo *= 1.0 + grain * uGrain * 0.08 * uCrumple;

  vec3 nFlat = vec3(0.0, 0.0, 1.0);
  float L = lightAt(n) / lightAt(nFlat);
  L += (max(dot(n, uKeyD), 0.0) - max(dot(nG, uKeyD), 0.0)) * 0.6;
  L *= 1.0 - max(-fold, 0.0) * 0.28;
  L += max(fold, 0.0) * 0.1;

  float rake = (max(dot(n, uRake), 0.0) - max(dot(nFlat, uRake), 0.0) * (1.0 - uCrumple)) * uRakeAmt * 1.3;
  vec3 V = normalize(uEye - vPos);
  vec3 H = normalize(uKey + V);
  float shin = mix(18.0, 96.0, uGloss);
  float ks = mix(0.015, 0.14, uGloss);
  float spec = pow(max(dot(n, H), 0.0), shin) * ks * uCrumple;
  float specR = pow(max(dot(n, normalize(uRake + V)), 0.0), shin * 0.7) * 0.12 * uRakeAmt * uCrumple;

  vec3 col = albedo * (L * vAO + rake * 0.35) + mix(vec3(1.0), toLinear(uAccent), 0.35) * (spec + specR);
  float alpha = aa * surfaceAlpha * uFade;
  outColor = vec4(toSRGB(col) * alpha, alpha);
}`;

const VS_MASK = `#version 300 es
in vec3 aPos;
uniform vec3 uDir;
uniform vec2 uHalf;
void main() {
  vec2 p = aPos.xy - (uDir.xy / max(0.05, uDir.z)) * aPos.z;
  gl_Position = vec4(p / uHalf, 0.0, 1.0);
}`;

const FS_MASK = `#version 300 es
precision mediump float;
uniform vec4 uCol;
out vec4 o;
void main() { o = uCol; }`;

const VS_QUAD = `#version 300 es
in vec2 aQ;
out vec2 vUV;
void main() {
  vUV = aQ * 0.5 + 0.5;
  gl_Position = vec4(aQ, 0.0, 1.0);
}`;

const FS_BLUR = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uTex;
uniform vec2 uStepA;
uniform vec2 uStepB;
out vec4 o;
void main() {
  vec2 acc = vec2(0.0);
  float wsum = 0.0;
  for (int i = -12; i <= 12; i++) {
    float x = float(i);
    float w = exp(-x * x / 72.0);
    acc.x += texture(uTex, vUV + uStepA * x).r * w;
    acc.y += texture(uTex, vUV + uStepB * x).g * w;
    wsum += w;
  }
  o = vec4(acc / wsum, 0.0, 1.0);
}`;

const FS_SHADOW = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uTex;
uniform vec3 uShadow;
uniform vec2 uAmt;
out vec4 o;
void main() {
  vec2 m = texture(uTex, vUV).rg;
  float a = clamp(m.r * uAmt.x + m.g * uAmt.y, 0.0, 1.0);
  o = vec4(uShadow * a, a);
}`;

function compileProgram(
  gl: WebGL2RenderingContext,
  vsSrc: string,
  fsSrc: string
): { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> } {
  const p = gl.createProgram();
  if (!p) throw new Error("Failed to create WebGL program");
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vsSrc],
    [gl.FRAGMENT_SHADER, fsSrc],
  ] as const) {
    const s = gl.createShader(type);
    if (!s) throw new Error("Failed to create shader");
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s) || "Shader compile error";
      gl.deleteShader(s);
      gl.deleteProgram(p);
      throw new Error(log);
    }
    gl.attachShader(p, s);
    gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p) || "Program link error";
    gl.deleteProgram(p);
    throw new Error(log);
  }
  const u: Record<string, WebGLUniformLocation | null> = {};
  const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(p, i);
    if (info) u[info.name] = gl.getUniformLocation(p, info.name);
  }
  return { p, u };
}

class SharedSphericalCrumpleEngine {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  d: CrumpleMeshData;
  paperProg: ReturnType<typeof compileProgram>;
  maskProg: ReturnType<typeof compileProgram>;
  blurProg: ReturnType<typeof compileProgram>;
  shadowProg: ReturnType<typeof compileProgram>;
  fanStart: Int32Array;
  fan: Int32Array;
  pos: Float32Array;
  fn: Float32Array;
  fu: Float32Array;
  ao: Float32Array;
  bRest: WebGLBuffer;
  quadVao: WebGLVertexArrayObject;
  quadBuf: WebGLBuffer;
  neutralTex: WebGLTexture;
  creaseMaps = new Map<string, CreaseTextureEntry>();
  creaseQueue: CreaseQueueItem[] = [];
  shadowRTs = new Map<string, ShadowTarget>();
  items = new Map<string, StageItem>();
  pumpFrame = -1;
  pumpSpent = 0;
  lost = false;

  constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, data: CrumpleMeshData) {
    this.canvas = canvas;
    this.gl = gl;
    this.d = data;

    this.paperProg = compileProgram(gl, VS_PAPER, FS_PAPER);
    this.maskProg = compileProgram(gl, VS_MASK, FS_MASK);
    this.blurProg = compileProgram(gl, VS_QUAD, FS_BLUR);
    this.shadowProg = compileProgram(gl, VS_QUAD, FS_SHADOW);

    const { N, F, faces, rest } = data;
    const fanStart = new Int32Array(N + 1);
    for (let i = 0; i < F * 3; i++) fanStart[faces[i] + 1]++;
    for (let i = 0; i < N; i++) fanStart[i + 1] += fanStart[i];
    const fan = new Int32Array(F * 3);
    const fill = fanStart.slice(0, N);
    for (let f = 0; f < F; f++) {
      for (let c = 0; c < 3; c++) fan[fill[faces[f * 3 + c]]++] = f;
    }
    this.fanStart = fanStart;
    this.fan = fan;
    this.pos = new Float32Array(N * 3);
    this.fn = new Float32Array(F * 3);
    this.fu = new Float32Array(F * 3);
    this.ao = new Float32Array(N);

    const soupRest = new Float32Array(F * 6);
    for (let i = 0; i < F * 3; i++) {
      soupRest[i * 2] = rest[faces[i] * 2];
      soupRest[i * 2 + 1] = rest[faces[i] * 2 + 1];
    }
    const bRest = gl.createBuffer();
    if (!bRest) throw new Error("Failed to create rest UV buffer");
    this.bRest = bRest;
    gl.bindBuffer(gl.ARRAY_BUFFER, bRest);
    gl.bufferData(gl.ARRAY_BUFFER, soupRest, gl.STATIC_DRAW);

    const quadVao = gl.createVertexArray();
    const quadBuf = gl.createBuffer();
    if (!quadVao || !quadBuf) throw new Error("Failed to create quad VAO");
    this.quadVao = quadVao;
    this.quadBuf = quadBuf;
    gl.bindVertexArray(quadVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    for (const pr of [this.blurProg, this.shadowProg]) {
      const loc = gl.getAttribLocation(pr.p, "aQ");
      if (loc >= 0) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      }
    }
    gl.bindVertexArray(null);

    const neutralTex = gl.createTexture();
    if (!neutralTex) throw new Error("Failed to create neutral texture");
    this.neutralTex = neutralTex;
    gl.bindTexture(gl.TEXTURE_2D, neutralTex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([128, 128, 128, 0])
    );
  }

  private getItem(key: string): StageItem {
    const existing = this.items.get(key);
    if (existing) return existing;

    const gl = this.gl;
    const F = this.d.F;
    const soupPos = new Float32Array(F * 9);
    const soupNrm = new Float32Array(F * 9);
    const soupAO = new Float32Array(F * 3);

    const vao = gl.createVertexArray();
    const maskVao = gl.createVertexArray();
    if (!vao || !maskVao) throw new Error("Failed to create VAO");

    const P = this.paperProg.p;
    gl.bindVertexArray(vao);
    const mk = (arr: Float32Array, name: string, size: number) => {
      const b = gl.createBuffer();
      if (!b) throw new Error("Failed to create buffer");
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW);
      const loc = gl.getAttribLocation(P, name);
      if (loc >= 0) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      }
      return b;
    };
    const bPos = mk(soupPos, "aPos", 3);
    const bNrm = mk(soupNrm, "aNormal", 3);
    const bAO = mk(soupAO, "aAO", 1);

    const lr = gl.getAttribLocation(P, "aRest");
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bRest);
    if (lr >= 0) {
      gl.enableVertexAttribArray(lr);
      gl.vertexAttribPointer(lr, 2, gl.FLOAT, false, 0, 0);
    }

    gl.bindVertexArray(maskVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bPos);
    const lm = gl.getAttribLocation(this.maskProg.p, "aPos");
    if (lm >= 0) {
      gl.enableVertexAttribArray(lm);
      gl.vertexAttribPointer(lm, 3, gl.FLOAT, false, 0, 0);
    }
    gl.bindVertexArray(null);

    const tex = gl.createTexture();
    if (!tex) throw new Error("Failed to create item texture");
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([14, 12, 16, 255])
    );

    const item: StageItem = {
      vao,
      maskVao,
      bPos,
      bNrm,
      bAO,
      tex,
      hasImage: 0,
      soupPos,
      soupNrm,
      soupAO,
      builtKey: "",
      crumpleAmt: 0,
    };
    this.items.set(key, item);
    return item;
  }

  hasCardImage(key: string): boolean {
    const it = this.items.get(key);
    return Boolean(it && it.hasImage > 0.5);
  }

  setCardImage(key: string, source: HTMLCanvasElement): void {
    const gl = this.gl;
    const it = this.getItem(key);
    gl.bindTexture(gl.TEXTURE_2D, it.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    it.hasImage = 1;
  }

  removeItem(key: string): void {
    const it = this.items.get(key);
    if (!it) return;
    const gl = this.gl;
    gl.deleteVertexArray(it.vao);
    gl.deleteVertexArray(it.maskVao);
    gl.deleteBuffer(it.bPos);
    gl.deleteBuffer(it.bNrm);
    gl.deleteBuffer(it.bAO);
    gl.deleteTexture(it.tex);
    this.items.delete(key);
  }

  private creaseKey(w: number, h: number, seed: number) {
    const s = Math.min(1, 512 / Math.max(w, h, 1));
    const tw = Math.max(64, Math.round((w * s) / 32) * 32);
    const th = Math.max(64, Math.round((h * s) / 32) * 32);
    return { w: tw, h: th, key: `${tw}x${th}:${seed}` };
  }

  isCreaseReady(w: number, h: number, seed: number): boolean {
    const info = this.creaseKey(w, h, seed);
    this.ensureCreaseEntry(w, h, seed);
    const m = this.creaseMaps.get(info.key);
    return Boolean(m && m.ready);
  }

  pumpCrease(budgetMs: number, frame: number): void {
    const t0 = performance.now();
    if (frame !== this.pumpFrame) {
      this.pumpFrame = frame;
      this.pumpSpent = 0;
    }
    let remaining = budgetMs - this.pumpSpent;
    if (remaining <= 0) return;

    const gl = this.gl;
    try {
      while (this.creaseQueue.length > 0) {
        const q = this.creaseQueue[0];
        const m = this.creaseMaps.get(q.key);
        if (!m || t0 - m.used > 3000) {
          this.creaseQueue.shift();
          if (m) {
            gl.deleteTexture(m.tex);
            this.creaseMaps.delete(q.key);
          }
          continue;
        }
        if (!q.data) {
          let step = q.job.next();
          while (!step.done && performance.now() - t0 < remaining) {
            step = q.job.next();
          }
          if (!step.done) return;
          q.data = step.value;
          if (performance.now() - t0 >= remaining * 0.65) return;
        }
        this.creaseQueue.shift();
        gl.bindTexture(gl.TEXTURE_2D, m.tex);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, q.w, q.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, q.data);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        m.ready = true;
        q.data = null;
        remaining = budgetMs - this.pumpSpent - (performance.now() - t0);
        if (remaining <= 0) return;
      }
    } finally {
      this.pumpSpent += performance.now() - t0;
    }
  }

  private ensureCreaseEntry(w: number, h: number, seed: number): WebGLTexture {
    const { w: tw, h: th, key } = this.creaseKey(w, h, seed);
    const now = performance.now();
    let m = this.creaseMaps.get(key);
    if (!m) {
      if (this.creaseMaps.size >= 6) {
        let oldest = "";
        let ot = Infinity;
        for (const [k, v] of this.creaseMaps) {
          if (v.ready && v.used < ot) {
            ot = v.used;
            oldest = k;
          }
        }
        const old = oldest ? this.creaseMaps.get(oldest) : undefined;
        if (old) {
          this.gl.deleteTexture(old.tex);
          this.creaseMaps.delete(oldest);
        }
      }
      const tex = this.gl.createTexture();
      if (!tex) return this.neutralTex;
      m = { tex, w: tw, h: th, seed, ready: false, used: now };
      this.creaseMaps.set(key, m);
      this.creaseQueue.push({ key, w: tw, h: th, job: creaseMapJob(tw, th, seed), data: null });
    }
    m.used = now;
    if (m.ready) return m.tex;
    let fallback: CreaseTextureEntry | null = null;
    for (const v of this.creaseMaps.values()) {
      if (v.ready && v.seed === seed && (!fallback || v.used > fallback.used)) fallback = v;
    }
    return fallback ? fallback.tex : this.neutralTex;
  }

  private ensureShadowRT(w: number, h: number): ShadowTarget | null {
    const key = `${w}x${h}`;
    const now = performance.now();
    const hit = this.shadowRTs.get(key);
    if (hit) {
      hit.used = now;
      return hit;
    }
    const gl = this.gl;
    if (this.shadowRTs.size >= 4) {
      let oldest = "";
      let ot = Infinity;
      for (const [k, v] of this.shadowRTs) {
        if (v.used < ot) {
          ot = v.used;
          oldest = k;
        }
      }
      const old = oldest ? this.shadowRTs.get(oldest) : undefined;
      if (old) {
        for (const x of [old.a, old.b]) {
          gl.deleteTexture(x.t);
          gl.deleteFramebuffer(x.fb);
        }
        this.shadowRTs.delete(oldest);
      }
    }
    const mk = () => {
      const t = gl.createTexture();
      const fb = gl.createFramebuffer();
      if (!t || !fb) return null;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, fb };
    };
    const a = mk();
    const b = mk();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!a || !b) return null;
    const rt: ShadowTarget = { w, h, used: now, a, b };
    this.shadowRTs.set(key, rt);
    return rt;
  }

  private buildMesh(it: StageItem, params: CrumpleRenderParams): void {
    const { N, F, K, keys, faces, relief, crumple, center, rest } = this.d;
    const rawP = clamp01((params.edge - 0.022) / 0.978);
    const pSmooth = rawP * rawP * (3 - 2 * rawP);
    const p = 0.28 * rawP + 0.72 * pSmooth;
    const u = p * (K - 1);
    const k1 = Math.min(K - 2, Math.floor(u));
    const t = u - k1;
    const k0 = Math.max(0, k1 - 1);
    const k2 = k1 + 1;
    const k3 = Math.min(K - 1, k1 + 2);
    const t2 = t * t;
    const t3 = t2 * t;
    const w0 = -0.5 * t3 + t2 - 0.5 * t;
    const w1 = 1.5 * t3 - 2.5 * t2 + 1;
    const w2 = -1.5 * t3 + 2 * t2 + 0.5 * t;
    const w3 = 0.5 * t3 - 0.5 * t2;

    const c = crumple[k1] * (1 - t) + crumple[k2] * t;
    it.crumpleAmt = c;

    const W = params.width;
    const H = params.height;
    const baseS = Math.sqrt(W * H);
    const S = Math.min(baseS, Math.min(W * 1.02, 1020));
    // Gradually gather into a 3D paper sphere centered in the horizon, then draw smoothly inward
    const shrinkT = clamp01((params.edge - 0.5) / 0.495);
    const shrinkEase = shrinkT * shrinkT * (3 - 2 * shrinkT);
    const collapseShrink = 1 - shrinkEase * 0.86;
    const ballSize = 1.04 * collapseShrink;
    const bs = 1 + (ballSize - 1) * c;
    const sx = (W + (S - W) * c) * bs;
    const sy = (H + (S - H) * c) * bs;
    const ccx = (center[k1 * 2] * (1 - t) + center[k2 * 2] * t) * c;
    const ccy = (center[k1 * 2 + 1] * (1 - t) + center[k2 * 2 + 1] * t) * c;

    const sd = params.seed;
    const twistSign = params.isWhite ? -1 : 1;
    const dir = params.dir === 0 ? 1 : params.dir;
    const tiltAxis = hash01(sd, 1) * Math.PI * 2;
    const tilt = dir * (0.35 + 0.45 * hash01(sd, 2)) * c * c;
    const spin = twistSign * dir * (0.35 + 0.55 * hash01(sd, 4)) * c;
    const ax = Math.cos(tiltAxis);
    const ay = Math.sin(tiltAxis);
    const ct = Math.cos(tilt);
    const stn = Math.sin(tilt);
    const cr = Math.cos(spin);
    const sr = Math.sin(spin);

    const pos = this.pos;
    const b0 = k0 * N * 3;
    const b1 = k1 * N * 3;
    const b2 = k2 * N * 3;
    const b3 = k3 * N * 3;

    let zc = 0;
    for (let v = 0; v < N; v++) {
      zc += keys[b1 + v * 3 + 2] * (1 - t) + keys[b2 + v * 3 + 2] * t;
    }
    zc = (zc / N) * S * bs;

    let minZ = 1e9;
    for (let v = 0; v < N; v++) {
      const i = v * 3;
      const x = (w0 * keys[b0 + i] + w1 * keys[b1 + i] + w2 * keys[b2 + i] + w3 * keys[b3 + i] - ccx) * sx;
      const y =
        (w0 * keys[b0 + i + 1] + w1 * keys[b1 + i + 1] + w2 * keys[b2 + i + 1] + w3 * keys[b3 + i + 1] - ccy) * sy;
      const z =
        Math.max(
          0,
          w0 * keys[b0 + i + 2] + w1 * keys[b1 + i + 2] + w2 * keys[b2 + i + 2] + w3 * keys[b3 + i + 2]
        ) *
          S *
          bs -
        zc;
      const d = ax * x + ay * y;
      const rx = x * ct + ay * z * stn + ax * d * (1 - ct);
      const ry = y * ct - ax * z * stn + ay * d * (1 - ct);
      const rz = z * ct + (ax * y - ay * x) * stn;
      pos[i] = rx * cr - ry * sr;
      pos[i + 1] = rx * sr + ry * cr;
      pos[i + 2] = rz;
      if (rz < minZ) minZ = rz;
    }

    const flat = Math.pow(1 - c, 3);
    const reliefT = clamp01((params.edge - 0.03) / 0.18);
    const reliefEase = reliefT * reliefT * (3 - 2 * reliefT);
    const reliefAmp = 0.012 * S * flat * reliefEase;
    const curlAmp = 0.024 * S * flat * reliefEase;
    const cu = [hash01(sd, 8), hash01(sd, 9), hash01(sd, 10), hash01(sd, 11)].map((v) => v * v);
    for (let v = 0; v < N; v++) {
      const i = v * 3;
      const ru = rest[v * 2];
      const rv = rest[v * 2 + 1];
      const d0 = Math.max(0, 1 - Math.hypot(ru, 1 - rv) / 0.42);
      const d1 = Math.max(0, 1 - Math.hypot(1 - ru, 1 - rv) / 0.42);
      const d2 = Math.max(0, 1 - Math.hypot(1 - ru, rv) / 0.42);
      const d3 = Math.max(0, 1 - Math.hypot(ru, rv) / 0.42);
      const curl =
        cu[0] * d0 * d0 * d0 + cu[1] * d1 * d1 * d1 + cu[2] * d2 * d2 * d2 + cu[3] * d3 * d3 * d3;
      pos[i + 2] += -minZ + (relief[v] + 0.4) * reliefAmp + curl * curlAmp;
    }

    const fn = this.fn;
    const fu = this.fu;
    for (let f = 0; f < F; f++) {
      const a = faces[f * 3] * 3;
      const b = faces[f * 3 + 1] * 3;
      const cc = faces[f * 3 + 2] * 3;
      const e1x = pos[b] - pos[a],
        e1y = pos[b + 1] - pos[a + 1],
        e1z = pos[b + 2] - pos[a + 2];
      const e2x = pos[cc] - pos[a],
        e2y = pos[cc + 1] - pos[a + 1],
        e2z = pos[cc + 2] - pos[a + 2];
      const nx = e1y * e2z - e1z * e2y;
      const ny = e1z * e2x - e1x * e2z;
      const nz = e1x * e2y - e1y * e2x;
      fn[f * 3] = nx;
      fn[f * 3 + 1] = ny;
      fn[f * 3 + 2] = nz;
      const l = Math.hypot(nx, ny, nz) || 1;
      fu[f * 3] = nx / l;
      fu[f * 3 + 1] = ny / l;
      fu[f * 3 + 2] = nz / l;
    }

    let mx = 0,
      my = 0,
      mz = 0;
    for (let v = 0; v < N; v++) {
      mx += pos[v * 3];
      my += pos[v * 3 + 1];
      mz += pos[v * 3 + 2];
    }
    mx /= N;
    my /= N;
    mz /= N;
    const ao = this.ao;
    let rmax = 1e-6;
    for (let v = 0; v < N; v++) {
      const r = Math.hypot(pos[v * 3] - mx, pos[v * 3 + 1] - my, pos[v * 3 + 2] - mz);
      ao[v] = r;
      if (r > rmax) rmax = r;
    }
    const aoAmt = c * c;
    for (let v = 0; v < N; v++) {
      let tt = clamp01((ao[v] / rmax - 0.45) / 0.5);
      tt = tt * tt * (3 - 2 * tt);
      ao[v] = 1 - aoAmt * (1 - tt) * 0.78;
    }

    const cosT = Math.cos((48 * Math.PI) / 180);
    const fanStart = this.fanStart;
    const fan = this.fan;
    const sp = it.soupPos;
    const sn = it.soupNrm;
    const sa = it.soupAO;
    for (let f = 0; f < F; f++) {
      const ux = fu[f * 3],
        uy = fu[f * 3 + 1],
        uz = fu[f * 3 + 2];
      for (let k = 0; k < 3; k++) {
        const v = faces[f * 3 + k];
        let nx = 0,
          ny = 0,
          nz = 0;
        for (let j = fanStart[v]; j < fanStart[v + 1]; j++) {
          const g = fan[j];
          if (fu[g * 3] * ux + fu[g * 3 + 1] * uy + fu[g * 3 + 2] * uz >= cosT) {
            nx += fn[g * 3];
            ny += fn[g * 3 + 1];
            nz += fn[g * 3 + 2];
          }
        }
        const l = Math.hypot(nx, ny, nz) || 1;
        const s = (f * 3 + k) * 3;
        sn[s] = nx / l;
        sn[s + 1] = ny / l;
        sn[s + 2] = nz / l;
        sp[s] = pos[v * 3];
        sp[s + 1] = pos[v * 3 + 1];
        sp[s + 2] = pos[v * 3 + 2];
        sa[f * 3 + k] = ao[v];
      }
    }

    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, it.bPos);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, sp);
    gl.bindBuffer(gl.ARRAY_BUFFER, it.bNrm);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, sn);
    gl.bindBuffer(gl.ARRAY_BUFFER, it.bAO);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, sa);
  }

  render(params: CrumpleRenderParams): { pw: number; ph: number } {
    const gl = this.gl;
    const cw = params.width + params.margin * 2;
    const ch = params.height + params.margin * 2;
    const maxPx = 1408;
    const effScale = Math.min(params.dpr, maxPx / Math.max(cw, ch, 1));
    const pw = Math.max(1, Math.round(cw * effScale));
    const ph = Math.max(1, Math.round(ch * effScale));

    if (this.canvas.width < pw || this.canvas.height < ph) {
      this.canvas.width = Math.max(this.canvas.width, pw);
      this.canvas.height = Math.max(this.canvas.height, ph);
    }

    const it = this.getItem(params.key);
    const geoKey = `${params.width}|${params.height}|${params.seed}|${params.edge.toFixed(4)}|${params.dir}|${params.isWhite ? 1 : 0}`;
    if (it.builtKey !== geoKey) {
      this.buildMesh(it, params);
      it.builtKey = geoKey;
    }

    const creaseTex = this.ensureCreaseEntry(params.width, params.height, params.seed);
    const halfW = cw / 2;
    const halfH = ch / 2;
    const S = Math.sqrt(params.width * params.height);
    const D = Math.max(params.width, params.height) * 2.6;
    const kd = [-0.2635, 0.3387, 0.9033];

    // Shadow mask + Gaussian blur pass
    const sw = Math.max(64, Math.round(cw / 4));
    const sh = Math.max(64, Math.round(ch / 4));
    const rt = this.ensureShadowRT(sw, sh);
    if (rt && params.edge > 0.01) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, rt.a.fb);
      gl.viewport(0, 0, sw, sh);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.blendEquation(gl.MAX);
      gl.useProgram(this.maskProg.p);
      gl.uniform2f(this.maskProg.u.uHalf, halfW, halfH);
      gl.bindVertexArray(it.maskVao);

      gl.colorMask(true, false, false, false);
      gl.uniform3f(this.maskProg.u.uDir, 0, 0, 1);
      gl.uniform4f(this.maskProg.u.uCol, 1, 0, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, this.d.F * 3);

      gl.colorMask(false, true, false, false);
      gl.uniform3f(this.maskProg.u.uDir, kd[0], kd[1], kd[2]);
      gl.uniform4f(this.maskProg.u.uCol, 0, 1, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, this.d.F * 3);

      gl.colorMask(true, true, true, true);
      gl.blendEquation(gl.FUNC_ADD);
      gl.disable(gl.BLEND);

      gl.useProgram(this.blurProg.p);
      gl.bindVertexArray(this.quadVao);
      const ra = (S * 0.026) / 4 / 6;
      const rk = (S * 0.012) / 4 / 6;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, rt.b.fb);
      gl.bindTexture(gl.TEXTURE_2D, rt.a.t);
      gl.uniform1i(this.blurProg.u.uTex, 0);
      gl.uniform2f(this.blurProg.u.uStepA, ra / sw, 0);
      gl.uniform2f(this.blurProg.u.uStepB, rk / sw, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.bindFramebuffer(gl.FRAMEBUFFER, rt.a.fb);
      gl.bindTexture(gl.TEXTURE_2D, rt.b.t);
      gl.uniform2f(this.blurProg.u.uStepA, 0, ra / sh);
      gl.uniform2f(this.blurProg.u.uStepB, 0, rk / sh);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, pw, ph);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const fadeT = clamp01((params.edge - 0.76) / 0.235);
    const fade = 1 - fadeT * fadeT * (3 - 2 * fadeT);
    const settleT = clamp01((params.edge - 0.022) / 0.09);
    const shadowFade = settleT * settleT * (3 - 2 * settleT) * fade;

    if (rt && params.edge > 0.022 && shadowFade > 0.002) {
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(this.shadowProg.p);
      gl.bindVertexArray(this.quadVao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, rt.a.t);
      gl.uniform1i(this.shadowProg.u.uTex, 0);
      if (params.isWhite) {
        gl.uniform3f(this.shadowProg.u.uShadow, 0.0, 0.12, 0.14);
      } else {
        gl.uniform3f(this.shadowProg.u.uShadow, 0.02, 0.01, 0.0);
      }
      const sa = (0.34 + 0.14 * clamp01(params.edge * 1.8)) * shadowFade;
      gl.uniform2f(this.shadowProg.u.uAmt, sa * 0.55, sa * 0.45);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);

    gl.useProgram(this.paperProg.p);
    const U = this.paperProg.u;
    gl.uniform2f(U.uHalf, halfW, halfH);
    gl.uniform1f(U.uD, D);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, creaseTex);
    gl.uniform1i(U.uCrease, 1);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, it.tex);
    gl.uniform1i(U.uImage, 0);
    gl.uniform1f(U.uHasImage, it.hasImage);

    if (params.isWhite) {
      gl.uniform3f(U.uPaper, 0.035, 0.065, 0.08);
      gl.uniform3f(U.uBackPaper, 0.03, 0.11, 0.13);
      gl.uniform3f(U.uAccent, 0.0, 0.81, 0.66);
    } else {
      gl.uniform3f(U.uPaper, 0.055, 0.051, 0.071);
      gl.uniform3f(U.uBackPaper, 0.078, 0.058, 0.046);
      gl.uniform3f(U.uAccent, 1.0, 0.48, 0.1);
    }

    gl.uniform3f(U.uKey, kd[0], kd[1], kd[2]);
    const kaz = Math.atan2(kd[1], kd[0]);
    const kel = (38 * Math.PI) / 180;
    gl.uniform3f(U.uKeyD, Math.cos(kaz) * Math.cos(kel), Math.sin(kaz) * Math.cos(kel), Math.sin(kel));
    gl.uniform3f(U.uFill, 0.722, -0.309, 0.619);

    const re = 0.32;
    gl.uniform3f(
      U.uRake,
      Math.cos(params.rakeAngle) * Math.cos(re),
      Math.sin(params.rakeAngle) * Math.cos(re),
      Math.sin(re)
    );
    gl.uniform1f(U.uRakeAmt, params.rakeAmt);
    gl.uniform1f(U.uGloss, 0.34);
    gl.uniform1f(U.uGrain, 0.9);
    gl.uniform1f(U.uCrumple, it.crumpleAmt);
    gl.uniform3f(U.uEye, 0, 0, D);
    gl.uniform2f(U.uSheetPx, params.width, params.height);
    gl.uniform1f(U.uRadius, params.cornerRadius);

    const creaseT = clamp01((params.edge - 0.065) / 0.4);
    const creaseScale = creaseT * creaseT * (3 - 2 * creaseT);
    gl.uniform1f(U.uCreaseAmt, 0.68 * creaseScale);
    gl.uniform1f(U.uFoldAmt, 0.78 * creaseScale);
    gl.uniform1f(U.uCrack, 0.22 * creaseScale);
    gl.uniform1f(U.uFade, fade);

    gl.bindVertexArray(it.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.d.F * 3);
    gl.bindVertexArray(null);

    return { pw, ph };
  }

  dispose(): void {
    const gl = this.gl;
    for (const key of Array.from(this.items.keys())) this.removeItem(key);
    for (const m of this.creaseMaps.values()) gl.deleteTexture(m.tex);
    this.creaseMaps.clear();
    this.creaseQueue.length = 0;
    for (const rt of this.shadowRTs.values()) {
      gl.deleteTexture(rt.a.t);
      gl.deleteFramebuffer(rt.a.fb);
      gl.deleteTexture(rt.b.t);
      gl.deleteFramebuffer(rt.b.fb);
    }
    this.shadowRTs.clear();
    gl.deleteBuffer(this.bRest);
    gl.deleteBuffer(this.quadBuf);
    gl.deleteVertexArray(this.quadVao);
    gl.deleteTexture(this.neutralTex);
    gl.deleteProgram(this.paperProg.p);
    gl.deleteProgram(this.maskProg.p);
    gl.deleteProgram(this.blurProg.p);
    gl.deleteProgram(this.shadowProg.p);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

export interface PaperRendererHandle {
  engine: SharedSphericalCrumpleEngine;
  listeners: Set<() => void>;
}

let sharedHandle: PaperRendererHandle | null = null;
let sharedPromise: Promise<PaperRendererHandle | null> | null = null;
let sharedUsers = 0;
let disposeTimer = 0;

export function acquirePaperRenderer(): Promise<PaperRendererHandle | null> {
  if (typeof document === "undefined") return Promise.resolve(null);
  if (disposeTimer) {
    window.clearTimeout(disposeTimer);
    disposeTimer = 0;
  }
  sharedUsers += 1;
  if (sharedHandle && !sharedHandle.engine.lost) {
    return Promise.resolve(sharedHandle);
  }
  if (!sharedPromise) {
    sharedPromise = loadCrumpleMeshData()
      .then((meshData) => {
        const canvas = document.createElement("canvas");
        const gl = canvas.getContext("webgl2", {
          antialias: true,
          premultipliedAlpha: true,
          alpha: true,
        });
        if (!gl) return null;
        const engine = new SharedSphericalCrumpleEngine(canvas, gl, meshData);
        const handle: PaperRendererHandle = { engine, listeners: new Set() };
        canvas.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          engine.lost = true;
          handle.listeners.forEach((fn) => fn());
        });
        sharedHandle = handle;
        return handle;
      })
      .catch(() => null)
      .finally(() => {
        sharedPromise = null;
      });
  }
  return sharedPromise;
}

export function releasePaperRenderer(handle: PaperRendererHandle | null): void {
  sharedUsers = Math.max(0, sharedUsers - 1);
  if (sharedUsers > 0 || !handle) return;
  disposeTimer = window.setTimeout(() => {
    disposeTimer = 0;
    if (sharedUsers === 0 && sharedHandle === handle) {
      handle.engine.dispose();
      sharedHandle = null;
    }
  }, 4000);
}
