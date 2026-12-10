let cachedStyleCss: string | null = null;
let embeddedFontCssCache: string | null = null;
let embeddedFontCssPromise: Promise<string> | null = null;
let fontsMarker = "pending";
const fontDataUriPromises = new Map<string, Promise<string>>();
const imageDataUrlCache = new Map<string, string>();
const snapshotCache = new Map<string, HTMLCanvasElement>();
const pendingWebglSnapshots = new WeakSet<HTMLCanvasElement>();

interface CanvasBlitRect {
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
  br: number;
  pillText: string;
  pillX: number;
  pillY: number;
  pillW: number;
  pillH: number;
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function collectSameOriginCss(): string {
  if (cachedStyleCss !== null) return cachedStyleCss;
  const chunks: string[] = [];
  for (let i = 0; i < document.styleSheets.length; i++) {
    const sheet = document.styleSheets[i];
    try {
      const rules = sheet.cssRules;
      if (!rules) continue;
      for (let j = 0; j < rules.length; j++) {
        const rule = rules[j];
        if (rule.type === CSSRule.IMPORT_RULE) continue;
        chunks.push(rule.cssText);
      }
    } catch {
    }
  }
  cachedStyleCss = chunks.join("\n");
  return cachedStyleCss;
}

function imageElementToDataUrl(img: HTMLImageElement): string | null {
  const src = img.currentSrc || img.src;
  if (!src) return null;
  if (src.startsWith("data:")) return src;
  const cached = imageDataUrlCache.get(src);
  if (cached) return cached;
  if (!img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) return null;

  try {
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    const dataUrl = c.toDataURL("image/png");
    imageDataUrlCache.set(src, dataUrl);
    return dataUrl;
  } catch {
    return null;
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function unicodeRangeCoversLatin(rangeExpr: string): boolean {
  const tokens = rangeExpr.split(",");
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i].trim().toUpperCase();
    if (!token.startsWith("U+")) continue;
    const body = token.slice(2);
    let lo = 0;
    let hi = 0;
    if (body.includes("-")) {
      const [a, b] = body.split("-");
      lo = parseInt(a, 16);
      hi = parseInt(b, 16);
    } else if (body.includes("?")) {
      lo = parseInt(body.replace(/\?/g, "0"), 16);
      hi = parseInt(body.replace(/\?/g, "F"), 16);
    } else {
      lo = parseInt(body, 16);
      hi = lo;
    }
    if (!Number.isNaN(lo) && !Number.isNaN(hi) && lo <= 0x00ff && hi >= 0x0020) {
      return true;
    }
  }
  return false;
}

function shouldKeepFontFaceBlock(block: string): boolean {
  const match = block.match(/unicode-range\s*:\s*([^;}]+)/i);
  if (!match) return true;
  return unicodeRangeCoversLatin(match[1]);
}

function fetchFontAsDataUri(fontUrl: string): Promise<string> {
  const existing = fontDataUriPromises.get(fontUrl);
  if (existing) return existing;

  const task = fetch(fontUrl, { mode: "cors", credentials: "omit" })
    .then(async (res) => {
      if (!res.ok) return "";
      const buf = await res.arrayBuffer();
      const lower = fontUrl.toLowerCase();
      const mime = lower.endsWith(".woff") ? "font/woff" : "font/woff2";
      return `data:${mime};base64,${arrayBufferToBase64(buf)}`;
    })
    .catch(() => "");

  fontDataUriPromises.set(fontUrl, task);
  return task;
}

function collectGoogleFontUrls(): string[] {
  const urls = new Set<string>();
  for (let i = 0; i < document.styleSheets.length; i++) {
    const sheet = document.styleSheets[i];
    if (sheet.href && sheet.href.includes("fonts.googleapis.com")) {
      urls.add(sheet.href);
    }
    try {
      const rules = sheet.cssRules;
      if (!rules) continue;
      for (let j = 0; j < rules.length; j++) {
        const rule = rules[j];
        if (rule.type === CSSRule.IMPORT_RULE) {
          const imp = rule as CSSImportRule;
          if (imp.href && imp.href.includes("fonts.googleapis.com")) {
            urls.add(imp.href);
          }
        }
      }
    } catch {
    }
  }
  document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]').forEach((link) => {
    if (link.href && link.href.includes("fonts.googleapis.com")) {
      urls.add(link.href);
    }
  });
  return Array.from(urls);
}

async function collectEmbeddedFontCss(): Promise<string> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return "";
  }
  if (embeddedFontCssCache !== null) {
    return embeddedFontCssCache;
  }
  if (embeddedFontCssPromise) {
    return embeddedFontCssPromise;
  }

  embeddedFontCssPromise = (async () => {
    try {
      const urls = collectGoogleFontUrls();
      if (urls.length === 0) {
        fontsMarker = "system";
        embeddedFontCssCache = "";
        return "";
      }

      const cssTexts = await Promise.all(
        urls.map((href) =>
          fetch(href, { mode: "cors", credentials: "omit" })
            .then((r) => (r.ok ? r.text() : ""))
            .catch(() => "")
        )
      );

      const blocks: string[] = [];
      for (const cssText of cssTexts) {
        const matched = cssText.match(/@font-face\s*\{[^}]*\}/gi);
        if (!matched) continue;
        for (const block of matched) {
          if (shouldKeepFontFaceBlock(block)) {
            blocks.push(block);
          }
        }
      }

      if (blocks.length === 0) {
        fontsMarker = "system";
        embeddedFontCssCache = "";
        return "";
      }

      const gstaticRegex = /url\(\s*(['"]?)(https:\/\/fonts\.gstatic\.com\/[^'")\s]+)\1\s*\)/gi;
      const neededUrls = new Set<string>();
      for (const block of blocks) {
        let m: RegExpExecArray | null;
        gstaticRegex.lastIndex = 0;
        while ((m = gstaticRegex.exec(block)) !== null) {
          neededUrls.add(m[2]);
        }
      }

      const resolvedEntries = await Promise.all(
        Array.from(neededUrls).map(async (u) => [u, await fetchFontAsDataUri(u)] as const)
      );
      const dataMap = new Map<string, string>();
      for (const [u, dataUri] of resolvedEntries) {
        if (dataUri) dataMap.set(u, dataUri);
      }

      const inlinedBlocks = blocks.map((block) =>
        block.replace(gstaticRegex, (full, _q, fontUrl: string) => {
          const dataUri = dataMap.get(fontUrl);
          return dataUri ? `url("${dataUri}")` : full;
        })
      );

      const combined = inlinedBlocks.join("\n");
      if (fontsMarker === "pending" && combined) {
        snapshotCache.clear();
      }
      fontsMarker = combined ? "embedded" : "system";
      embeddedFontCssCache = combined;
      return combined;
    } catch {
      fontsMarker = "system";
      embeddedFontCssCache = "";
      return "";
    } finally {
      embeddedFontCssPromise = null;
    }
  })();

  return embeddedFontCssPromise;
}

export async function preloadSnapshotFonts(): Promise<void> {
  if (typeof document === "undefined") return;
  try {
    const prevMarker = fontsMarker;
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    await collectEmbeddedFontCss();
    if (fontsMarker !== prevMarker) {
      snapshotCache.clear();
    }
  } catch {
  }
}

export function getCachedCardSnapshot(
  cacheKey: string,
  width: number,
  height: number
): HTMLCanvasElement | null {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  return snapshotCache.get(`${cacheKey}:${w}x${h}:${fontsMarker}`) ?? null;
}

export function isPendingWebglSnapshot(canvas: HTMLCanvasElement): boolean {
  return pendingWebglSnapshots.has(canvas);
}

export async function captureCardSnapshot(
  cardEl: HTMLElement,
  revealHiddenMotion = false,
  cacheKey?: string
): Promise<HTMLCanvasElement | null> {
  if (typeof document === "undefined" || typeof XMLSerializer === "undefined") {
    return null;
  }

  try {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
  } catch {
  }
  const embeddedFontCss = await collectEmbeddedFontCss();

  const w = Math.max(1, Math.round(cardEl.offsetWidth));
  const h = Math.max(1, Math.round(cardEl.offsetHeight));
  if (w <= 2 || h <= 2) return null;

  const fullKey = cacheKey ? `${cacheKey}:${w}x${h}:${fontsMarker}` : null;
  if (fullKey) {
    const existing = snapshotCache.get(fullKey);
    if (existing) return existing;
  }

  const cardRect = cardEl.getBoundingClientRect();
  const rectScaleX = cardRect.width > 0 ? cardRect.width / w : 1;
  const rectScaleY = cardRect.height > 0 ? cardRect.height / h : 1;

  const clone = cardEl.cloneNode(true) as HTMLElement;
  clone.style.width = `${w}px`;
  clone.style.height = `${h}px`;
  clone.style.margin = "0";
  clone.style.boxSizing = "border-box";

  clone.querySelectorAll("[data-crumple-canvas]").forEach((el) => el.remove());

  const origInputs = cardEl.querySelectorAll("input");
  const cloneInputs = clone.querySelectorAll("input");
  origInputs.forEach((inp, idx) => {
    const target = cloneInputs[idx];
    if (!target) return;
    target.setAttribute("value", inp.value);
    if (inp.checked) target.setAttribute("checked", "checked");
  });

  const origTextareas = cardEl.querySelectorAll("textarea");
  const cloneTextareas = clone.querySelectorAll("textarea");
  origTextareas.forEach((ta, idx) => {
    const target = cloneTextareas[idx];
    if (target) target.textContent = ta.value;
  });

  const blits: CanvasBlitRect[] = [];
  let hasPendingWebgl = false;

  const origCanvases = Array.from(cardEl.querySelectorAll("canvas")).filter(
    (c) => !c.hasAttribute("data-crumple-canvas")
  );
  const cloneCanvases = Array.from(clone.querySelectorAll("canvas"));
  origCanvases.forEach((origCanvas, idx) => {
    const cloneCanvas = cloneCanvases[idx];
    if (!cloneCanvas) return;

    const r = origCanvas.getBoundingClientRect();
    const cs = getComputedStyle(origCanvas);
    const parentFrame =
      origCanvas.closest<HTMLElement>(".rounded-2xl") ||
      origCanvas.parentElement?.parentElement?.parentElement;
    const parentCs = parentFrame ? getComputedStyle(parentFrame) : cs;
    const frameRect = parentFrame ? parentFrame.getBoundingClientRect() : r;
    const clipLeft = Math.max(r.left, frameRect.left + (parseFloat(parentCs.borderLeftWidth) || 0));
    const clipTop = Math.max(r.top, frameRect.top + (parseFloat(parentCs.borderTopWidth) || 0));
    const clipRight = Math.min(r.right, frameRect.right - (parseFloat(parentCs.borderRightWidth) || 0));
    const clipBottom = Math.min(r.bottom, frameRect.bottom - (parseFloat(parentCs.borderBottomWidth) || 0));
    const rx = Math.max(0, (clipLeft - cardRect.left) / rectScaleX);
    const ry = Math.max(0, (clipTop - cardRect.top) / rectScaleY);
    const rw = Math.max(0, Math.min(w - rx, (clipRight - clipLeft) / rectScaleX));
    const rh = Math.max(0, Math.min(h - ry, (clipBottom - clipTop) / rectScaleY));
    const br = Math.max(0, (parseFloat(parentCs.borderRadius) || parseFloat(cs.borderRadius) || 14) - 1);

    let pillText = "";
    let pillX = 0;
    let pillY = 0;
    let pillW = 0;
    let pillH = 0;
    const pillHost = origCanvas.parentElement?.parentElement?.parentElement || parentFrame;
    const overlayPill =
      pillHost?.querySelector<HTMLElement>(":scope > div.pointer-events-none") ||
      parentFrame?.querySelector<HTMLElement>(":scope > div.pointer-events-none, :scope > div > div.pointer-events-none");
    if (overlayPill && overlayPill.textContent?.trim()) {
      const pr = overlayPill.getBoundingClientRect();
      pillText = overlayPill.textContent.trim();
      pillX = (pr.left - cardRect.left) / rectScaleX;
      pillY = (pr.top - cardRect.top) / rectScaleY;
      pillW = pr.width / rectScaleX;
      pillH = pr.height / rectScaleY;
    }

    const isCanvasReady =
      origCanvas.dataset.sceneReady === "true" &&
      origCanvas.width > 0 &&
      origCanvas.height > 0 &&
      rw > 2 &&
      rh > 2;

    if (origCanvas.dataset.sceneReady !== "true") {
      hasPendingWebgl = true;
    } else if (isCanvasReady) {
      blits.push({
        canvas: origCanvas,
        x: rx,
        y: ry,
        w: rw,
        h: rh,
        br,
        pillText,
        pillX,
        pillY,
        pillW,
        pillH,
      });
    }

    const r3fWrap = cloneCanvas.parentElement?.parentElement;
    if (r3fWrap) {
      Array.from(r3fWrap.children).forEach((child) => {
        if (!child.contains(cloneCanvas)) child.remove();
      });
    }

    const placeholder = document.createElement("div");
    placeholder.className = cloneCanvas.className;
    placeholder.style.cssText = cloneCanvas.style.cssText;
    placeholder.style.width =
      cs.width && cs.width !== "auto"
        ? cs.width
        : `${Math.max(1, origCanvas.clientWidth)}px`;
    placeholder.style.height =
      cs.height && cs.height !== "auto"
        ? cs.height
        : `${Math.max(1, origCanvas.clientHeight)}px`;
    placeholder.style.display = "block";
    placeholder.style.boxSizing = "border-box";
    placeholder.style.borderRadius = cs.borderRadius || "16px";
    if (isCanvasReady) {
      placeholder.style.backgroundColor = "transparent";
      placeholder.style.backgroundImage = "none";
      placeholder.style.border = "none";
    } else {
      placeholder.style.backgroundColor = "#121110";
      placeholder.style.backgroundImage =
        "radial-gradient(circle at 50% 45%, rgba(255, 122, 26, 0.12) 0%, rgba(18, 17, 16, 0.96) 72%)";
      placeholder.style.border = "1px solid rgba(255, 122, 26, 0.35)";
    }
    cloneCanvas.replaceWith(placeholder);
  });

  const origImgs = Array.from(cardEl.querySelectorAll("img"));
  const cloneImgs = Array.from(clone.querySelectorAll<HTMLImageElement>("img"));
  cloneImgs.forEach((cloneImg, idx) => {
    const origImg = origImgs[idx];
    if (!origImg) return;
    const dataUrl = imageElementToDataUrl(origImg);
    if (dataUrl) {
      cloneImg.src = dataUrl;
      cloneImg.removeAttribute("srcset");
    }
  });

  const allCloneEls = [clone, ...Array.from(clone.querySelectorAll<HTMLElement>("*"))];
  allCloneEls.forEach((cloneEl) => {
    if (cloneEl.getAttribute("data-snapshot-hidden") === "true") {
      cloneEl.style.display = "none";
      return;
    }
    if (cloneEl.style.transform && cloneEl.style.transform.includes("rotateY(180deg)")) {
      cloneEl.style.transform = "none";
    }
    if (revealHiddenMotion) {
      if (cloneEl.style.opacity === "0") {
        cloneEl.style.opacity = "1";
      }
      if (cloneEl.style.transform && cloneEl.style.transform !== "none") {
        cloneEl.style.transform = "none";
      }
    }
  });

  const svgNS = "http://www.w3.org/2000/svg";
  const xhtmlNS = "http://www.w3.org/1999/xhtml";

  const vpW = Math.max(w, window.innerWidth || w);
  const vpH = Math.max(h, window.innerHeight || h);

  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("xmlns", svgNS);
  svg.setAttribute("width", String(vpW));
  svg.setAttribute("height", String(vpH));
  svg.setAttribute("viewBox", `0 0 ${vpW} ${vpH}`);

  const fo = document.createElementNS(svgNS, "foreignObject");
  fo.setAttribute("x", "0");
  fo.setAttribute("y", "0");
  fo.setAttribute("width", String(w));
  fo.setAttribute("height", String(h));

  const rootCs = getComputedStyle(document.documentElement);
  const bodyCs = document.body ? getComputedStyle(document.body) : rootCs;

  const wrapper = document.createElementNS(xhtmlNS, "div");
  wrapper.setAttribute("xmlns", xhtmlNS);
  wrapper.style.width = `${w}px`;
  wrapper.style.height = `${h}px`;
  wrapper.style.margin = "0";
  wrapper.style.padding = "0";
  wrapper.style.overflow = "hidden";
  wrapper.style.backgroundColor = "transparent";
  wrapper.style.fontFamily =
    bodyCs.fontFamily ||
    '"Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, sans-serif';
  wrapper.style.fontSize = rootCs.fontSize || "16px";
  wrapper.style.lineHeight = "1.5";
  wrapper.style.colorScheme = "dark";
  wrapper.style.setProperty("-webkit-font-smoothing", "antialiased");
  wrapper.style.setProperty("-moz-osx-font-smoothing", "grayscale");
  wrapper.style.textRendering = "optimizeLegibility";

  const styleEl = document.createElementNS(xhtmlNS, "style");
  const baseCss = collectSameOriginCss();
  styleEl.textContent = embeddedFontCss ? `${embeddedFontCss}\n${baseCss}` : baseCss;
  wrapper.appendChild(styleEl);
  wrapper.appendChild(clone);
  fo.appendChild(wrapper);
  svg.appendChild(fo);

  const svgString = new XMLSerializer().serializeToString(svg);
  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;

  const maxTexSide = 2048;
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  const scale = Math.min(dpr, maxTexSide / Math.max(w, h));
  const outW = Math.max(2, Math.round(w * scale));
  const outH = Math.max(2, Math.round(h * scale));

  return new Promise<HTMLCanvasElement | null>((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      try {
        const out = document.createElement("canvas");
        out.width = outW;
        out.height = outH;
        const ctx = out.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.clearRect(0, 0, outW, outH);
        ctx.drawImage(img, 0, 0, w, h, 0, 0, outW, outH);

        for (const item of blits) {
          try {
            ctx.save();
            traceRoundedRect(
              ctx,
              item.x * scale,
              item.y * scale,
              item.w * scale,
              item.h * scale,
              item.br * scale
            );
            ctx.clip();
            ctx.drawImage(
              item.canvas,
              item.x * scale,
              item.y * scale,
              item.w * scale,
              item.h * scale
            );
            ctx.restore();

            if (item.pillText && item.pillW > 10 && item.pillH > 10) {
              ctx.save();
              const px = item.pillX * scale;
              const py = item.pillY * scale;
              const pw = item.pillW * scale;
              const ph = item.pillH * scale;
              ctx.font = `500 ${Math.round(11 * scale)}px "JetBrains Mono", monospace`;
              const dotR = 3.5 * scale;
              const gap = 7 * scale;
              const padX = 13 * scale;
              const textW = ctx.measureText(item.pillText).width;
              const contentW = dotR * 2 + gap + textW;
              const capsuleW = Math.max(pw, contentW + padX * 2);
              const capsuleX = px + (pw - capsuleW) * 0.5;
              traceRoundedRect(ctx, capsuleX, py, capsuleW, ph, ph * 0.5);
              ctx.fillStyle = "rgba(18, 17, 16, 0.92)";
              ctx.fill();
              ctx.lineWidth = Math.max(1, scale);
              ctx.strokeStyle = "rgba(232, 184, 109, 0.25)";
              ctx.stroke();
              const startX = capsuleX + (capsuleW - contentW) * 0.5;
              const midY = py + ph * 0.5;
              ctx.beginPath();
              ctx.arc(startX + dotR, midY, dotR, 0, Math.PI * 2);
              ctx.fillStyle = "#FF7A1A";
              ctx.fill();
              ctx.fillStyle = "#F5F0E6";
              ctx.textBaseline = "middle";
              ctx.textAlign = "left";
              ctx.fillText(item.pillText, startX + dotR * 2 + gap, midY);
              ctx.restore();
            }
          } catch {
          }
        }

        if (hasPendingWebgl) {
          pendingWebglSnapshots.add(out);
        } else if (fullKey) {
          for (const key of Array.from(snapshotCache.keys())) {
            if (key.startsWith(`${cacheKey}:`) && key !== fullKey) {
              snapshotCache.delete(key);
            }
          }
          snapshotCache.set(fullKey, out);
        }
        resolve(out);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = svgUrl;
  });
}

export function clearSnapshotCache(): void {
  snapshotCache.clear();
}

const hotMeta = (import.meta as unknown as {
  hot?: { dispose: (cb: () => void) => void };
}).hot;
if (hotMeta) {
  hotMeta.dispose(() => {
    snapshotCache.clear();
  });
}
