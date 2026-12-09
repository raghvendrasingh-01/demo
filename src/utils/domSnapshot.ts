let cachedStyleCss: string | null = null;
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

export function getCachedCardSnapshot(
  cacheKey: string,
  width: number,
  height: number
): HTMLCanvasElement | null {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  return snapshotCache.get(`${cacheKey}:${w}x${h}`) ?? null;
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
  const w = Math.max(1, Math.round(cardEl.offsetWidth));
  const h = Math.max(1, Math.round(cardEl.offsetHeight));
  if (w <= 2 || h <= 2) return null;

  const fullKey = cacheKey ? `${cacheKey}:${w}x${h}` : null;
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
    const rx = (r.left - cardRect.left) / rectScaleX;
    const ry = (r.top - cardRect.top) / rectScaleY;
    const rw = r.width / rectScaleX;
    const rh = r.height / rectScaleY;
    const parentFrame = origCanvas.closest("#tech > div, #contact > div") || origCanvas.parentElement?.parentElement?.parentElement;
    const parentCs = parentFrame ? getComputedStyle(parentFrame) : cs;
    const br = parseFloat(parentCs.borderRadius) || parseFloat(cs.borderRadius) || 14;

    let pillText = "";
    let pillX = 0;
    let pillY = 0;
    let pillW = 0;
    let pillH = 0;
    const overlayPill = parentFrame?.querySelector<HTMLElement>(":scope > div.pointer-events-none");
    if (overlayPill && overlayPill.textContent?.trim()) {
      const pr = overlayPill.getBoundingClientRect();
      pillText = overlayPill.textContent.trim();
      pillX = (pr.left - cardRect.left) / rectScaleX;
      pillY = (pr.top - cardRect.top) / rectScaleY;
      pillW = pr.width / rectScaleX;
      pillH = pr.height / rectScaleY;
    }

    if (origCanvas.dataset.sceneReady !== "true") {
      hasPendingWebgl = true;
    } else if (origCanvas.width > 0 && origCanvas.height > 0 && rw > 2 && rh > 2) {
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
    placeholder.style.backgroundColor = "#121110";
    placeholder.style.backgroundImage =
      "radial-gradient(circle at 50% 45%, rgba(255, 122, 26, 0.12) 0%, rgba(18, 17, 16, 0.96) 72%)";
    placeholder.style.border = "1px solid rgba(255, 122, 26, 0.35)";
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

  if (revealHiddenMotion) {
    const allCloneEls = [clone, ...Array.from(clone.querySelectorAll<HTMLElement>("*"))];
    allCloneEls.forEach((el) => {
      if (el.style.opacity === "0") {
        el.style.opacity = "1";
      }
      if (el.style.transform && el.style.transform !== "none") {
        el.style.transform = "none";
      }
    });
  }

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

  const wrapper = document.createElementNS(xhtmlNS, "div");
  wrapper.setAttribute("xmlns", xhtmlNS);
  wrapper.style.width = `${w}px`;
  wrapper.style.height = `${h}px`;
  wrapper.style.margin = "0";
  wrapper.style.padding = "0";
  wrapper.style.overflow = "hidden";
  wrapper.style.backgroundColor = "transparent";
  wrapper.style.fontFamily =
    '"Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, sans-serif';
  wrapper.style.fontSize =
    getComputedStyle(document.documentElement).fontSize || "16px";
  wrapper.style.colorScheme = "dark";

  const styleEl = document.createElementNS(xhtmlNS, "style");
  styleEl.textContent = collectSameOriginCss();
  wrapper.appendChild(styleEl);
  wrapper.appendChild(clone);
  fo.appendChild(wrapper);
  svg.appendChild(fo);

  const svgString = new XMLSerializer().serializeToString(svg);
  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;

  const maxTexSide = 1600;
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
              traceRoundedRect(ctx, px, py, pw, ph, ph * 0.5);
              ctx.fillStyle = "rgba(18, 17, 16, 0.92)";
              ctx.fill();
              ctx.lineWidth = Math.max(1, scale);
              ctx.strokeStyle = "rgba(232, 184, 109, 0.25)";
              ctx.stroke();
              ctx.fillStyle = "#F5F0E6";
              ctx.font = `${Math.round(11 * scale)}px "JetBrains Mono", monospace`;
              ctx.textBaseline = "middle";
              ctx.textAlign = "center";
              ctx.fillText(item.pillText, px + pw * 0.5, py + ph * 0.5);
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
