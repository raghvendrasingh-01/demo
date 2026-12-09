/**
 * Generates realistic residual crumpled-and-unfolded paper crease maps
 * (faceted studio light/shadow shading + hairline fiber stress lines + fold valleys)
 * so settled portfolio sections read like printed obsidian paper that has already
 * been crumpled and unfolded — eliminating any plain UI/glass mismatch before & after crumbling.
 */

export interface CreasedPaperTextures {
  baseUrl: string;
  highlightUrl: string;
}

const layerCache = new Map<string, CreasedPaperTextures>();

export function hashStageSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) % 997) + 17;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function triangulate(xs: number[], ys: number[]): number[] {
  const n = xs.length;
  let minX = xs[0],
    maxX = xs[0],
    minY = ys[0],
    maxY = ys[0];
  for (let i = 1; i < n; i++) {
    if (xs[i] < minX) minX = xs[i];
    if (xs[i] > maxX) maxX = xs[i];
    if (ys[i] < minY) minY = ys[i];
    if (ys[i] > maxY) maxY = ys[i];
  }
  const dx = maxX - minX || 1;
  const dy = maxY - minY || 1;
  const dm = Math.max(dx, dy);
  const mx = (minX + maxX) * 0.5;
  const my = (minY + maxY) * 0.5;

  const px = xs.slice();
  const py = ys.slice();
  px.push(mx - 20 * dm, mx, mx + 20 * dm);
  py.push(my - dm, my + 20 * dm, my - dm);

  const ta = [n];
  const tb = [n + 1];
  const tc = [n + 2];
  const cx: number[] = [];
  const cy: number[] = [];
  const cr2: number[] = [];
  const dead: boolean[] = [];

  const circum = (id: number, i0: number, i1: number, i2: number) => {
    const ax = px[i0],
      ay = py[i0];
    const bx = px[i1],
      by = py[i1];
    const ccx = px[i2],
      ccy = py[i2];
    const dd = 2 * (ax * (by - ccy) + bx * (ccy - ay) + ccx * (ay - by));
    if (Math.abs(dd) < 1e-9) {
      cx[id] = mx;
      cy[id] = my;
      cr2[id] = 1e18;
      return;
    }
    const a2 = ax * ax + ay * ay;
    const b2 = bx * bx + by * by;
    const c2 = ccx * ccx + ccy * ccy;
    const ux = (a2 * (by - ccy) + b2 * (ccy - ay) + c2 * (ay - by)) / dd;
    const uy = (a2 * (ccx - bx) + b2 * (ax - ccx) + c2 * (bx - ax)) / dd;
    cx[id] = ux;
    cy[id] = uy;
    cr2[id] = (ux - ax) * (ux - ax) + (uy - ay) * (uy - ay);
  };

  circum(0, n, n + 1, n + 2);
  dead.push(false);

  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => px[a] - px[b]);
  for (const i of order) {
    const x = px[i];
    const y = py[i];
    const bad: number[] = [];
    for (let id = 0; id < ta.length; id++) {
      if (dead[id]) continue;
      const ddx = x - cx[id];
      const ddy = y - cy[id];
      if (ddx * ddx + ddy * ddy <= cr2[id] + 1e-6) {
        bad.push(id);
        dead[id] = true;
      }
    }
    const polyA: number[] = [];
    const polyB: number[] = [];
    for (let bi = 0; bi < bad.length; bi++) {
      const id = bad[bi];
      const triE: Array<[number, number]> = [
        [ta[id], tb[id]],
        [tb[id], tc[id]],
        [tc[id], ta[id]],
      ];
      for (const [e0, e1] of triE) {
        let shared = false;
        for (let bj = 0; bj < bad.length; bj++) {
          if (bj === bi) continue;
          const jd = bad[bj];
          const jE: Array<[number, number]> = [
            [ta[jd], tb[jd]],
            [tb[jd], tc[jd]],
            [tc[jd], ta[jd]],
          ];
          for (const [f0, f1] of jE) {
            if ((e0 === f0 && e1 === f1) || (e0 === f1 && e1 === f0)) {
              shared = true;
              break;
            }
          }
          if (shared) break;
        }
        if (!shared) {
          polyA.push(e0);
          polyB.push(e1);
        }
      }
    }
    for (let e = 0; e < polyA.length; e++) {
      const id = ta.length;
      ta.push(polyA[e]);
      tb.push(polyB[e]);
      tc.push(i);
      dead.push(false);
      circum(id, polyA[e], polyB[e], i);
    }
  }

  const out: number[] = [];
  for (let id = 0; id < ta.length; id++) {
    if (dead[id]) continue;
    const a = ta[id],
      b = tb[id],
      c = tc[id];
    if (a < n && b < n && c < n) out.push(a, b, c);
  }
  return out;
}

interface MeshLayerConfig {
  count: number;
  amp: number;
  clustered: boolean;
  shadeAlpha: number;
  ridgeBaseAlpha: number;
  valleyBaseAlpha: number;
  ridgeHiAlpha: number;
  valleyHiAlpha: number;
  lineW: number;
}

export function getCreasedPaperTextures(
  stageKey: string,
  width: number,
  height: number
): CreasedPaperTextures | null {
  if (typeof document === "undefined") return null;

  const wRaw = Math.max(240, Math.round(width));
  const hRaw = Math.max(240, Math.round(height));
  const aspectBucket = Math.round((hRaw / wRaw) * 16);
  const cacheKey = `${stageKey}:${aspectBucket}`;
  const cached = layerCache.get(cacheKey);
  if (cached) return cached;

  const maxW = 860;
  const scale = Math.min(1, maxW / Math.max(wRaw, hRaw * 0.72));
  const w = Math.max(256, Math.round(wRaw * scale));
  const h = Math.max(256, Math.round(hRaw * scale));
  const S = Math.max(w, h);
  const pxScale = S / 860;

  const baseCanvas = document.createElement("canvas");
  baseCanvas.width = w;
  baseCanvas.height = h;
  const baseCtx = baseCanvas.getContext("2d");

  const hiCanvas = document.createElement("canvas");
  hiCanvas.width = w;
  hiCanvas.height = h;
  const hiCtx = hiCanvas.getContext("2d");

  if (!baseCtx || !hiCtx) return null;

  const rnd = mulberry32(hashStageSeed(stageKey));
  const kd = [-0.34, 0.42, 0.842]; // Upper-left warm raking key light matching WebGL

  // Generate density blobs so crumple foci look organically pressed
  const blobs = Array.from({ length: 5 }, () => ({
    x: rnd() * w,
    y: rnd() * h,
    r2: Math.pow((0.14 + 0.22 * rnd()) * S, 2),
    wt: 0.75 + 1.35 * rnd(),
  }));
  const densityAt = (x: number, y: number): number => {
    let d = 0.42;
    for (const b of blobs) {
      const dx = x - b.x;
      const dy = y - b.y;
      d += b.wt * Math.exp(-(dx * dx + dy * dy) / b.r2);
    }
    return d;
  };

  // Subtle macro paper bend lines across sheet corners/edges
  baseCtx.clearRect(0, 0, w, h);
  hiCtx.clearRect(0, 0, w, h);

  const macroFolds = 3;
  for (let m = 0; m < macroFolds; m++) {
    const cx = (0.18 + 0.64 * rnd()) * w;
    const cy = (0.18 + 0.64 * rnd()) * h;
    const ang = (rnd() - 0.5) * Math.PI * 0.9 + (m % 2 === 0 ? 0.4 : -0.8);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const len = S * 1.4;
    const spread = S * (0.09 + 0.08 * rnd());

    const grad = baseCtx.createLinearGradient(
      cx - nx * spread,
      cy - ny * spread,
      cx + nx * spread,
      cy + ny * spread
    );
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(0.46, "rgba(255,228,194,0.045)");
    grad.addColorStop(0.5, "rgba(0,0,0,0.28)");
    grad.addColorStop(0.54, "rgba(255,222,182,0.03)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    baseCtx.fillStyle = grad;
    baseCtx.fillRect(0, 0, w, h);

    // Delicate torn fiber line along the main bend spine
    const p0x = cx - Math.cos(ang) * len;
    const p0y = cy - Math.sin(ang) * len;
    const p1x = cx + Math.cos(ang) * len;
    const p1y = cy + Math.sin(ang) * len;
    for (const [ctxTarget, alpha] of [
      [baseCtx, 0.2],
      [hiCtx, 0.12],
    ] as const) {
      ctxTarget.save();
      ctxTarget.strokeStyle = `rgba(255, 224, 186, ${alpha})`;
      ctxTarget.lineWidth = Math.max(0.75, pxScale * 0.95);
      ctxTarget.setLineDash([12 * pxScale, 3 * pxScale, 28 * pxScale, 4 * pxScale]);
      ctxTarget.beginPath();
      ctxTarget.moveTo(p0x, p0y);
      ctxTarget.lineTo(p1x, p1y);
      ctxTarget.stroke();
      ctxTarget.restore();
    }
  }

  const drawMeshLayer = (cfg: MeshLayerConfig) => {
    const pad = S * 0.14;
    const W2 = w + pad * 2;
    const H2 = h + pad * 2;
    const spacing = Math.sqrt((W2 * H2) / cfg.count);
    const minDist = spacing * 0.52;
    const xs: number[] = [];
    const ys: number[] = [];

    let tries = 0;
    while (xs.length < cfg.count && tries < cfg.count * 26) {
      tries++;
      const x = -pad + rnd() * W2;
      const y = -pad + rnd() * H2;
      const d = cfg.clustered ? densityAt(x, y) : 1;
      if (cfg.clustered && rnd() * 2.4 > d) continue;
      const r = minDist / Math.sqrt(d);
      const r2 = r * r;
      let ok = true;
      for (let j = 0; j < xs.length; j++) {
        const dx = xs[j] - x;
        const dy = ys[j] - y;
        if (dx * dx + dy * dy < r2) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      xs.push(x);
      ys.push(y);
    }

    const P = xs.length;
    if (P < 4) return;
    const zs = new Float32Array(P);
    for (let i = 0; i < P; i++) {
      const d = cfg.clustered ? densityAt(xs[i], ys[i]) : 1;
      zs[i] = (rnd() * 2 - 1) * cfg.amp * (spacing / Math.sqrt(d));
    }

    const tri = triangulate(xs, ys);
    const T = tri.length / 3;
    const tNx = new Float32Array(T);
    const tNy = new Float32Array(T);
    const tNz = new Float32Array(T);
    const tCx = new Float32Array(T);
    const tCy = new Float32Array(T);

    // 1. Draw faceted light/shadow triangles onto base paper canvas
    for (let t = 0; t < T; t++) {
      const a = tri[t * 3];
      const b = tri[t * 3 + 1];
      const c = tri[t * 3 + 2];
      const x0 = xs[a],
        y0 = ys[a],
        z0 = zs[a];
      const x1 = xs[b],
        y1 = ys[b],
        z1 = zs[b];
      const x2 = xs[c],
        y2 = ys[c],
        z2 = zs[c];

      const ux = x1 - x0,
        uy = y1 - y0,
        uz = z1 - z0;
      const vx = x2 - x0,
        vy = y2 - y0,
        vz = z2 - z0;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      if (nz < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      tNx[t] = nx;
      tNy[t] = ny;
      tNz[t] = nz;
      tCx[t] = (x0 + x1 + x2) / 3;
      tCy[t] = (y0 + y1 + y2) / 3;

      const dot = nx * kd[0] + ny * kd[1] + nz * kd[2];
      const rel = clamp((dot - kd[2]) * 1.45, -1, 1);

      if (Math.abs(rel) > 0.025) {
        const col =
          rel > 0
            ? `rgba(255, 228, 194, ${(rel * cfg.shadeAlpha).toFixed(3)})`
            : `rgba(2, 2, 5, ${(Math.min(1, -rel * 1.35) * cfg.shadeAlpha * 2.2).toFixed(3)})`;
        baseCtx.fillStyle = col;
        baseCtx.strokeStyle = col;
        baseCtx.lineWidth = 0.6;
        baseCtx.beginPath();
        baseCtx.moveTo(x0, y0);
        baseCtx.lineTo(x1, y1);
        baseCtx.lineTo(x2, y2);
        baseCtx.closePath();
        baseCtx.fill();
        baseCtx.stroke();
      }
    }

    // 2. Draw organic ridge & valley crease marks along shared Delaunay triangle folds
    const edgeMap = new Map<number, [number, number, number]>();
    for (let t = 0; t < T; t++) {
      const i0 = tri[t * 3];
      const i1 = tri[t * 3 + 1];
      const i2 = tri[t * 3 + 2];
      const pairs: Array<[number, number]> = [
        [i0, i1],
        [i1, i2],
        [i2, i0],
      ];
      for (const [p, q] of pairs) {
        const lo = p < q ? p : q;
        const hi = p < q ? q : p;
        const key = lo * P + hi;
        const existing = edgeMap.get(key);
        if (!existing) {
          edgeMap.set(key, [t, lo, hi]);
        } else {
          const tOther = existing[0];
          const dotN = clamp(
            tNx[tOther] * tNx[t] + tNy[tOther] * tNy[t] + tNz[tOther] * tNz[t],
            -1,
            1
          );
          const angle = Math.acos(dotN);
          if (angle < 0.09) continue;

          // Edge direction vs centroid sign determines convex ridge vs concave valley
          const ex = xs[hi] - xs[lo];
          const ey = ys[hi] - ys[lo];
          const elen = Math.hypot(ex, ey) || 1;
          const enx = -ey / elen;
          const eny = ex / elen;
          const sOther = (tCx[tOther] - xs[lo]) * enx + (tCy[tOther] - ys[lo]) * eny;
          const sign = sOther >= 0 ? 1 : -1;
          const conv =
            ((tNx[t] - tNx[tOther]) * enx + (tNy[t] - tNy[tOther]) * eny) * sign;

          const strength = clamp((angle - 0.08) * 1.45, 0, 1);
          if (strength < 0.08) continue;

          // Organic edge wobble + hairline ink crack segments
          const mx = (xs[lo] + xs[hi]) * 0.5 + (rnd() - 0.5) * 4 * pxScale;
          const my = (ys[lo] + ys[hi]) * 0.5 + (rnd() - 0.5) * 4 * pxScale;
          const isRidge = conv >= 0;

          if (isRidge) {
            const ba = (cfg.ridgeBaseAlpha * strength * (0.55 + 0.45 * rnd())).toFixed(3);
            baseCtx.strokeStyle = `rgba(255, 222, 182, ${ba})`;
            baseCtx.lineWidth = cfg.lineW * (0.65 + 0.45 * strength);
            baseCtx.beginPath();
            baseCtx.moveTo(xs[lo], ys[lo]);
            baseCtx.quadraticCurveTo(mx, my, xs[hi], ys[hi]);
            baseCtx.stroke();

            if (strength > 0.22) {
              const ha = (cfg.ridgeHiAlpha * strength * (0.55 + 0.45 * rnd())).toFixed(3);
              hiCtx.strokeStyle = `rgba(255, 232, 200, ${ha})`;
              hiCtx.lineWidth = cfg.lineW * 0.85;
              hiCtx.beginPath();
              hiCtx.moveTo(xs[lo], ys[lo]);
              hiCtx.quadraticCurveTo(mx, my, xs[hi], ys[hi]);
              hiCtx.stroke();
            }
          } else {
            const va = (cfg.valleyBaseAlpha * strength * (0.6 + 0.4 * rnd())).toFixed(3);
            baseCtx.strokeStyle = `rgba(0, 0, 0, ${va})`;
            baseCtx.lineWidth = cfg.lineW * (1.25 + 0.75 * strength);
            baseCtx.beginPath();
            baseCtx.moveTo(xs[lo], ys[lo]);
            baseCtx.quadraticCurveTo(mx, my, xs[hi], ys[hi]);
            baseCtx.stroke();

            if (strength > 0.25) {
              const hva = (cfg.valleyHiAlpha * strength).toFixed(3);
              hiCtx.strokeStyle = `rgba(0, 0, 0, ${hva})`;
              hiCtx.lineWidth = cfg.lineW * 1.1;
              hiCtx.beginPath();
              hiCtx.moveTo(xs[lo], ys[lo]);
              hiCtx.quadraticCurveTo(mx, my, xs[hi], ys[hi]);
              hiCtx.stroke();
            }
          }
        }
      }
    }
  };

  // Octave 1: Macro sheet folds (deepest light/shadow plane tilt)
  drawMeshLayer({
    count: 68,
    amp: 0.42,
    clustered: true,
    shadeAlpha: 0.2,
    ridgeBaseAlpha: 0.24,
    valleyBaseAlpha: 0.42,
    ridgeHiAlpha: 0.14,
    valleyHiAlpha: 0.14,
    lineW: Math.max(0.85, pxScale * 1.05),
  });

  // Octave 2: Medium crinkle facets & secondary stress ridges
  drawMeshLayer({
    count: 155,
    amp: 0.24,
    clustered: true,
    shadeAlpha: 0.14,
    ridgeBaseAlpha: 0.17,
    valleyBaseAlpha: 0.3,
    ridgeHiAlpha: 0.1,
    valleyHiAlpha: 0.09,
    lineW: Math.max(0.65, pxScale * 0.78),
  });

  // Octave 3: Fine paper micro-creases concentrated toward outer corners
  drawMeshLayer({
    count: 220,
    amp: 0.13,
    clustered: false,
    shadeAlpha: 0.08,
    ridgeBaseAlpha: 0.11,
    valleyBaseAlpha: 0.2,
    ridgeHiAlpha: 0.06,
    valleyHiAlpha: 0.05,
    lineW: Math.max(0.5, pxScale * 0.55),
  });

  // Subtle corner & perimeter shadow vignette
  const rad = baseCtx.createRadialGradient(
    w * 0.45,
    h * 0.42,
    Math.min(w, h) * 0.25,
    w * 0.5,
    h * 0.5,
    Math.hypot(w, h) * 0.56
  );
  rad.addColorStop(0, "rgba(0,0,0,0)");
  rad.addColorStop(1, "rgba(0,0,0,0.34)");
  baseCtx.fillStyle = rad;
  baseCtx.fillRect(0, 0, w, h);

  const result: CreasedPaperTextures = {
    baseUrl: baseCanvas.toDataURL("image/png"),
    highlightUrl: hiCanvas.toDataURL("image/png"),
  };
  layerCache.set(cacheKey, result);
  return result;
}
