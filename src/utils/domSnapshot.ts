/**
 * Captures a live DOM section card (including nested Three.js WebGL canvases,
 * images, SVG icons, form inputs, and Tailwind styles) onto an offscreen
 * HTMLCanvasElement so it can be texture-mapped onto the 3D spherical crumple mesh.
 */

let cachedStyleCss: string | null = null;
const imageDataUrlCache = new Map<string, string>();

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
        // Skip external @import rules so SVG foreignObject does not stall on external fetches
        if (rule.type === CSSRule.IMPORT_RULE) continue;
        chunks.push(rule.cssText);
      }
    } catch {
      // Cross-origin stylesheet (e.g., Google Fonts stylesheet); skip safely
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

export async function captureCardSnapshot(
  cardEl: HTMLElement,
  revealHiddenMotion = false
): Promise<HTMLCanvasElement | null> {
  if (typeof document === "undefined" || typeof XMLSerializer === "undefined") {
    return null;
  }
  const w = Math.max(1, Math.round(cardEl.offsetWidth));
  const h = Math.max(1, Math.round(cardEl.offsetHeight));
  if (w <= 2 || h <= 2) return null;

  const clone = cardEl.cloneNode(true) as HTMLElement;
  clone.style.width = `${w}px`;
  clone.style.height = `${h}px`;
  clone.style.margin = "0";
  clone.style.boxSizing = "border-box";

  // Remove any overlay canvas inside clone
  clone.querySelectorAll("[data-crumple-canvas]").forEach((el) => el.remove());

  // Sync live form values into attributes so serialized XHTML retains user text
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

  // Replace live WebGL/2D canvases (EarthCanvas, TechConstellationCanvas) with PNG snapshots
  const origCanvases = Array.from(cardEl.querySelectorAll("canvas")).filter(
    (c) => !c.hasAttribute("data-crumple-canvas")
  );
  const cloneCanvases = Array.from(clone.querySelectorAll("canvas"));
  origCanvases.forEach((origCanvas, idx) => {
    const cloneCanvas = cloneCanvases[idx];
    if (!cloneCanvas || origCanvas.width <= 0 || origCanvas.height <= 0) return;
    try {
      const dataUrl = origCanvas.toDataURL("image/png");
      const img = document.createElement("img");
      img.setAttribute("data-from-canvas", "1");
      img.src = dataUrl;
      img.alt = "";
      img.className = cloneCanvas.className;
      const cs = getComputedStyle(origCanvas);
      img.style.cssText = cloneCanvas.style.cssText;
      img.style.width = cs.width || `${origCanvas.clientWidth}px`;
      img.style.height = cs.height || `${origCanvas.clientHeight}px`;
      img.style.display = "block";
      cloneCanvas.replaceWith(img);
    } catch {
      // Ignore if canvas cannot be read
    }
  });

  // Inline same-origin <img> sources so SVG foreignObject stays self-contained & untainted
  const origImgs = Array.from(cardEl.querySelectorAll("img"));
  const cloneImgs = Array.from(clone.querySelectorAll<HTMLImageElement>("img:not([data-from-canvas])"));
  cloneImgs.forEach((cloneImg, idx) => {
    const origImg = origImgs[idx];
    if (!origImg) return;
    const dataUrl = imageElementToDataUrl(origImg);
    if (dataUrl) {
      cloneImg.src = dataUrl;
      cloneImg.removeAttribute("srcset");
    }
  });

  // When pre-capturing an offscreen section before Framer whileInView fires,
  // un-hide motion wrappers inside the clone so entry uncrumpling reveals real content.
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
        resolve(out);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = svgUrl;
  });
}
