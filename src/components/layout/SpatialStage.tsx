import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import {
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  useExperienceControls,
  useSingularityMode,
} from "../../context/ExperienceContext";
import { playPaperCrumple } from "../../utils/sound";
import {
  acquirePaperRenderer,
  releasePaperRenderer,
  type PaperRendererHandle,
} from "../../utils/paperCrumpleEngine";
import {
  captureCardSnapshot,
  getCachedCardSnapshot,
  isPendingWebglSnapshot,
  preloadSnapshotFonts,
} from "../../utils/domSnapshot";
import {
  clamp01,
  computeStageZones,
  getZoneState,
  HANDOFF_EDGE,
  type ZoneState,
} from "../../utils/spatialZones";

interface SpatialStageProps {
  children: ReactNode;
  disableExit?: boolean;
}

interface CardBox {
  left: number;
  top: number;
  width: number;
  height: number;
  margin: number;
}

interface StageBoundsEntry {
  uid: string;
  docTop: number;
  docBottom: number;
  height: number;
  entryStart: number;
  exitEnd: number;
}

const stageRegistry = new Map<string, StageBoundsEntry>();
const activeCrumpleStages = new Set<string>();

function setStageCrumpleActive(uid: string, active: boolean) {
  const wasAnyActive = activeCrumpleStages.size > 0;
  if (active) {
    activeCrumpleStages.add(uid);
  } else {
    activeCrumpleStages.delete(uid);
  }
  const isAnyActive = activeCrumpleStages.size > 0;
  if (wasAnyActive !== isAnyActive && typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("raghav:crumple-active", {
        detail: { active: isAnyActive },
      })
    );
  }
}

function shouldYieldStage(
  uid: string,
  rawV: number,
  selfEntryStart: number,
  selfExitEnd: number
): boolean {
  const scrollY = typeof window !== "undefined" ? window.scrollY : 0;
  const vh = typeof window !== "undefined" ? Math.max(1, window.innerHeight) : 900;
  const myDist = Math.abs(clamp01(rawV) - 0.5);

  for (const entry of stageRegistry.values()) {
    if (entry.uid === uid) continue;
    const span = vh + Math.max(1, entry.height);
    const rectTop = entry.docTop - scrollY;
    const otherRawV = (vh - rectTop) / span;
    if (otherRawV > entry.entryStart + 0.002 && otherRawV < entry.exitEnd - 0.002) {
      const otherDist = Math.abs(otherRawV - 0.5);
      if (
        rawV <= selfEntryStart + 0.002 ||
        rawV >= selfExitEnd - 0.002 ||
        otherDist < myDist
      ) {
        return true;
      }
    }
  }
  return false;
}

const IDLE_RAKE_ANGLE = 2.35;

const hashSeed = (input: string): number => {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) % 97) + 3;
};

const SpatialStage = ({
  children,
  disableExit = false,
}: SpatialStageProps) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const outerMotionRef = useRef<HTMLDivElement>(null);
  const innerMotionRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<PaperRendererHandle | null>(null);
  const [webglReady, setWebglReady] = useState(false);

  const webglReadyRef = useRef(false);
  const snapshotReadyRef = useRef(false);
  const canvasPaintedRef = useRef(false);
  const capturingRef = useRef(false);
  const snapshotDimKeyRef = useRef("");
  const snapshotVersionRef = useRef(0);

  const metricsRef = useRef({
    docTop: 0,
    docCenterY: 0,
    height: 1,
    viewportCenterY: 0,
    entryStart: 0.08,
    entryEnd: 0.34,
    exitStart: 0.66,
    exitEnd: 0.9,
  });
  const cardBoxRef = useRef<CardBox>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    margin: 64,
  });
  const zoneRef = useRef<ZoneState>({ edge: 0, dir: 0 });
  const pointerRef = useRef({
    near: false,
    px: 0,
    py: 0,
    rakeAngle: IDLE_RAKE_ANGLE,
    rakeAmt: 0.35,
    targetAngle: IDLE_RAKE_ANGLE,
    targetAmt: 0.35,
  });
  const inViewRef = useRef(true);
  const dirtyRef = useRef(true);
  const kickDrawRef = useRef<(() => void) | null>(null);
  const drawRafRef = useRef(0);
  const hideCanvasRafRef = useRef(0);
  const lastDrawTimeRef = useRef(0);
  const prevEdgeRef = useRef(0);
  const jumpingRef = useRef(false);

  const uid = useId();
  const seed = useMemo(() => hashSeed(uid), [uid]);

  const { classicView, prefersReducedMotion, isMobile } =
    useExperienceControls();
  const singularityMode = useSingularityMode();
  const spatialActive = !classicView && !prefersReducedMotion && !isMobile;
  const isWhiteHole = singularityMode === "white";

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "end start"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 24,
    mass: 0.35,
  });

  const y = useMotionValue(0);
  const domOpacityMV = useMotionValue(1);
  const modeValue = useMotionValue(isWhiteHole ? 1 : 0);

  useEffect(() => {
    modeValue.set(isWhiteHole ? 1 : 0);
    dirtyRef.current = true;
  }, [isWhiteHole, modeValue]);

  useEffect(() => {
    if (!spatialActive) {
      webglReadyRef.current = false;
      setWebglReady(false);
      return;
    }
    let cancelled = false;
    let held: PaperRendererHandle | null = null;
    const onLost = () => {
      webglReadyRef.current = false;
      setWebglReady(false);
    };

    acquirePaperRenderer().then((handle) => {
      if (cancelled) {
        if (handle) releasePaperRenderer(handle);
        return;
      }
      if (!handle) {
        webglReadyRef.current = false;
        setWebglReady(false);
        return;
      }
      held = handle;
      rendererRef.current = handle;
      handle.listeners.add(onLost);
      webglReadyRef.current = true;
      setWebglReady(true);
    });

    return () => {
      cancelled = true;
      setStageCrumpleActive(uid, false);
      if (held) {
        held.listeners.delete(onLost);
        if (!held.engine.lost) {
          held.engine.removeItem(uid);
        }
        releasePaperRenderer(held);
      }
      rendererRef.current = null;
      webglReadyRef.current = false;
      snapshotReadyRef.current = false;
      canvasPaintedRef.current = false;
      snapshotDimKeyRef.current = "";
      setWebglReady(false);
    };
  }, [spatialActive, uid]);

  useEffect(() => {
    if (!spatialActive || !stageRef.current || typeof IntersectionObserver === "undefined") {
      inViewRef.current = true;
      return;
    }

    const activeObs = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        inViewRef.current = entry.isIntersecting;
        if (!entry.isIntersecting) {
          setStageCrumpleActive(uid, false);
        }
        kickDrawRef.current?.();
      },
      { rootMargin: "220px 0px 220px 0px" }
    );

    activeObs.observe(stageRef.current);
    return () => {
      activeObs.disconnect();
    };
  }, [spatialActive, uid]);

  useEffect(() => {
    if (!spatialActive) {
      y.set(0);
      domOpacityMV.set(1);
      return;
    }

    let alive = true;
    let idleKind: "idle" | "timeout" | null = null;
    let idleId = 0;
    let staggerTimer = 0;
    let waitPreloaderListener: (() => void) | null = null;

    const cancelIdlePrewarm = () => {
      if (waitPreloaderListener) {
        window.removeEventListener(
          "raghav:preloader-done",
          waitPreloaderListener
        );
        waitPreloaderListener = null;
      }
      if (staggerTimer) {
        window.clearTimeout(staggerTimer);
        staggerTimer = 0;
      }
      if (idleKind === "idle" && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      } else if (idleKind === "timeout") {
        window.clearTimeout(idleId);
      }
      idleKind = null;
      idleId = 0;
    };

    const refreshDomOpacity = () => {
      const { edge } = zoneRef.current;
      if (edge <= HANDOFF_EDGE) {
        if (innerMotionRef.current) innerMotionRef.current.style.visibility = "visible";
        domOpacityMV.set(1);
        return;
      }

      const canHideDom =
        webglReadyRef.current &&
        snapshotReadyRef.current &&
        canvasPaintedRef.current;
      if (canHideDom) {
        domOpacityMV.set(0);
        if (innerMotionRef.current) innerMotionRef.current.style.visibility = "hidden";
      } else if (
        webglReadyRef.current &&
        snapshotReadyRef.current &&
        !canvasPaintedRef.current &&
        edge < 0.985
      ) {
        if (innerMotionRef.current) innerMotionRef.current.style.visibility = "visible";
        domOpacityMV.set(1);
        kickDraw();
      } else {
        if (innerMotionRef.current) innerMotionRef.current.style.visibility = "visible";
        domOpacityMV.set(clamp01((0.92 - edge) / 0.16));
      }
    };

    const runSnapshot = async (forceReveal = false) => {
      if (!alive || capturingRef.current) return;
      const handle = rendererRef.current;
      const stageEl = stageRef.current;
      if (!handle || handle.engine.lost || !stageEl) return;
      const cardEl =
        stageEl.querySelector<HTMLElement>('[data-spatial-card="true"]') || stageEl;
      const w = Math.round(cardEl.offsetWidth);
      const h = Math.round(cardEl.offsetHeight);
      if (w <= 2 || h <= 2) return;

      const dimKey = `${w}x${h}`;
      const cacheKey = `${uid}#${snapshotVersionRef.current}`;
      const cached = getCachedCardSnapshot(cacheKey, w, h);
      if (cached) {
        if (snapshotDimKeyRef.current !== dimKey || !snapshotReadyRef.current) {
          handle.engine.setCardImage(uid, cached);
          snapshotDimKeyRef.current = dimKey;
          if (!snapshotReadyRef.current) {
            snapshotReadyRef.current = true;
          }
          refreshDomOpacity();
          kickDraw();
        }
        return;
      }

      capturingRef.current = true;
      try {
        const snap = await captureCardSnapshot(cardEl, forceReveal, cacheKey);
        if (!alive || !snap || !rendererRef.current || rendererRef.current.engine.lost) {
          return;
        }
        rendererRef.current.engine.setCardImage(uid, snap);
        snapshotDimKeyRef.current = isPendingWebglSnapshot(snap) ? "" : dimKey;
        if (!snapshotReadyRef.current) {
          snapshotReadyRef.current = true;
        }
        refreshDomOpacity();
        kickDraw();
      } finally {
        capturingRef.current = false;
      }
    };

    const scheduleIdlePrewarm = () => {
      const box = cardBoxRef.current;
      if (box.width <= 2 || box.height <= 2) return;
      const dimKey = `${Math.round(box.width)}x${Math.round(box.height)}`;
      if (snapshotDimKeyRef.current === dimKey && snapshotReadyRef.current) return;

      cancelIdlePrewarm();

      const enqueueIdle = () => {
        if (!alive) return;
        const stageEl = stageRef.current;
        const stageIndex = stageEl
          ? Math.max(
              0,
              Array.from(
                document.querySelectorAll("[data-spatial-wrapper]")
              ).indexOf(stageEl)
            )
          : 0;
        const staggerDelay = stageIndex * 180;

        const scheduleTask = () => {
          if (!alive) return;
          const task = () => {
            idleKind = null;
            idleId = 0;
            if (!alive) return;
            void runSnapshot(true);
          };

          if (typeof window.requestIdleCallback === "function") {
            idleKind = "idle";
            idleId = window.requestIdleCallback(task, { timeout: 800 });
          } else {
            idleKind = "timeout";
            idleId = window.setTimeout(task, 160);
          }
        };

        if (staggerDelay > 0) {
          staggerTimer = window.setTimeout(() => {
            staggerTimer = 0;
            scheduleTask();
          }, staggerDelay);
        } else {
          scheduleTask();
        }
      };

      const win = window as unknown as { __raghavPreloaderDone?: boolean };
      if (!win.__raghavPreloaderDone) {
        const onDone = () => {
          waitPreloaderListener = null;
          enqueueIdle();
        };
        waitPreloaderListener = onDone;
        window.addEventListener("raghav:preloader-done", onDone, { once: true });
        return;
      }

      enqueueIdle();
    };

    const syncCanvasElementBox = () => {
      const canvasEl = canvasRef.current;
      const box = cardBoxRef.current;
      if (!canvasEl || box.width <= 0 || box.height <= 0) return;
      canvasEl.style.left = `${box.left - box.margin}px`;
      canvasEl.style.top = `${box.top - box.margin}px`;
      canvasEl.style.width = `${box.width + box.margin * 2}px`;
      canvasEl.style.height = `${box.height + box.margin * 2}px`;
    };

    const cancelHideCanvasRaf = () => {
      if (hideCanvasRafRef.current) {
        window.cancelAnimationFrame(hideCanvasRafRef.current);
        hideCanvasRafRef.current = 0;
      }
    };

    const hideCanvasDeferred = (canvasEl: HTMLCanvasElement | null) => {
      canvasPaintedRef.current = false;
      if (!canvasEl || canvasEl.style.opacity === "0") return;
      if (hideCanvasRafRef.current) return;
      hideCanvasRafRef.current = window.requestAnimationFrame(() => {
        hideCanvasRafRef.current = 0;
        if (!alive) return;
        const { edge } = zoneRef.current;
        const stillShowing =
          snapshotReadyRef.current &&
          inViewRef.current &&
          edge > HANDOFF_EDGE &&
          edge < 0.985;
        if (!stillShowing && canvasEl) {
          canvasEl.style.opacity = "0";
        }
      });
    };

    const stopDrawLoop = () => {
      if (drawRafRef.current) {
        window.cancelAnimationFrame(drawRafRef.current);
        drawRafRef.current = 0;
      }
      lastDrawTimeRef.current = 0;
    };

    const drawPaperFrame = (now: number) => {
      drawRafRef.current = 0;
      if (!alive || !inViewRef.current) {
        setStageCrumpleActive(uid, false);
        stopDrawLoop();
        return;
      }

      const handle = rendererRef.current;
      const canvasEl = canvasRef.current;
      const box = cardBoxRef.current;
      if (!handle || handle.engine.lost || !canvasEl || box.width <= 1 || box.height <= 1) {
        setStageCrumpleActive(uid, false);
        stopDrawLoop();
        return;
      }

      const { edge, dir } = zoneRef.current;
      const showSphere =
        snapshotReadyRef.current && edge > HANDOFF_EDGE && edge < 0.985;
      if (!showSphere) {
        if (innerMotionRef.current) innerMotionRef.current.style.visibility = "visible";
        domOpacityMV.set(edge <= HANDOFF_EDGE ? 1 : clamp01((0.92 - edge) / 0.16));
        hideCanvasDeferred(canvasEl);
        setStageCrumpleActive(uid, false);
        stopDrawLoop();
        return;
      }

      cancelHideCanvasRaf();
      setStageCrumpleActive(uid, true);

      const dt = lastDrawTimeRef.current
        ? Math.min(0.05, (now - lastDrawTimeRef.current) / 1000)
        : 1 / 60;
      lastDrawTimeRef.current = now;

      const ptr = pointerRef.current;
      const k = 1 - Math.exp(-dt * 8);
      let busy = false;

      if (ptr.near) {
        const dx = ptr.px - box.width * 0.5;
        const dy = ptr.py - box.height * 0.5;
        ptr.targetAngle = Math.atan2(-dy, dx);
        const dist = Math.hypot(dx, dy) / Math.max(1, Math.hypot(box.width, box.height));
        ptr.targetAmt = 0.35 + 0.65 * Math.max(0, 1 - dist);
      } else {
        ptr.targetAngle = IDLE_RAKE_ANGLE;
        ptr.targetAmt = 0.38;
      }

      let da = ptr.targetAngle - ptr.rakeAngle;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      ptr.rakeAngle += da * k;
      ptr.rakeAmt += (ptr.targetAmt - ptr.rakeAmt) * k;
      if (Math.abs(da) > 0.002 || Math.abs(ptr.targetAmt - ptr.rakeAmt) > 0.002) {
        busy = true;
      }

      const engine = handle.engine;
      let mapPending = false;
      if (!engine.isCreaseReady(box.width, box.height, seed)) {
        engine.pumpCrease(6, now);
        if (engine.isCreaseReady(box.width, box.height, seed)) {
          dirtyRef.current = true;
        } else {
          mapPending = true;
        }
      }

      if (dirtyRef.current || busy) {
        const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 1) : 1;
        const { pw, ph } = engine.render({
          key: uid,
          width: box.width,
          height: box.height,
          margin: box.margin,
          dpr,
          seed,
          edge,
          dir,
          isWhite: modeValue.get() >= 0.5,
          rakeAngle: ptr.rakeAngle,
          rakeAmt: ptr.rakeAmt,
          cornerRadius: 24,
        });

        if (canvasEl.width !== pw || canvasEl.height !== ph) {
          canvasEl.width = pw;
          canvasEl.height = ph;
        }
        const ctx = canvasEl.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, pw, ph);
          ctx.drawImage(
            engine.canvas,
            0,
            engine.canvas.height - ph,
            pw,
            ph,
            0,
            0,
            pw,
            ph
          );
        }
        const exitFade =
          dir > 0 && edge > 0.84
            ? Math.max(0, 1 - (edge - 0.84) / 0.14)
            : 1;
        canvasEl.style.opacity = String(exitFade);
        canvasPaintedRef.current = true;
        domOpacityMV.set(0);
        if (innerMotionRef.current) innerMotionRef.current.style.visibility = "hidden";
        dirtyRef.current = false;
      } else if (Number(canvasEl.style.opacity) > 0) {
        canvasPaintedRef.current = true;
        domOpacityMV.set(0);
        if (innerMotionRef.current) innerMotionRef.current.style.visibility = "hidden";
      }

      if ((busy || mapPending) && inViewRef.current && showSphere) {
        drawRafRef.current = window.requestAnimationFrame(drawPaperFrame);
      } else {
        stopDrawLoop();
      }
    };

    const kickDraw = () => {
      dirtyRef.current = true;
      const { edge } = zoneRef.current;
      const activeCrumple =
        webglReadyRef.current &&
        snapshotReadyRef.current &&
        edge > HANDOFF_EDGE &&
        edge < 0.985;
      if (!activeCrumple || !inViewRef.current) {
        if (inViewRef.current && edge <= HANDOFF_EDGE) {
          if (innerMotionRef.current) innerMotionRef.current.style.visibility = "visible";
          domOpacityMV.set(1);
        }
        hideCanvasDeferred(canvasRef.current);
        setStageCrumpleActive(uid, false);
        stopDrawLoop();
        return;
      }
      cancelHideCanvasRaf();
      setStageCrumpleActive(uid, true);
      if (!drawRafRef.current && alive) {
        drawRafRef.current = window.requestAnimationFrame(drawPaperFrame);
      }
    };
    kickDrawRef.current = kickDraw;

    const measure = () => {
      const stageEl = stageRef.current;
      const outerEl = outerMotionRef.current;
      if (!stageEl) return;
      const rect = stageEl.getBoundingClientRect();
      const viewportH = window.innerHeight;
      inViewRef.current = rect.bottom >= -220 && rect.top <= viewportH + 220;
      const docTop = rect.top + window.scrollY;
      metricsRef.current.docTop = docTop;
      metricsRef.current.height = Math.max(1, rect.height);
      metricsRef.current.docCenterY = docTop + rect.height * 0.5;
      metricsRef.current.viewportCenterY = viewportH * 0.5;

      const bounds = computeStageZones(rect.height, viewportH, disableExit);
      metricsRef.current.entryStart = bounds.entryStart;
      metricsRef.current.entryEnd = bounds.entryEnd;
      metricsRef.current.exitStart = bounds.exitStart;
      metricsRef.current.exitEnd = bounds.exitEnd;

      stageRegistry.set(uid, {
        uid,
        docTop,
        docBottom: docTop + rect.height,
        height: Math.max(1, rect.height),
        entryStart: bounds.entryStart,
        exitEnd: bounds.exitEnd,
      });

      const cardEl = stageEl.querySelector<HTMLElement>('[data-spatial-card="true"]');
      const width = Math.max(1, cardEl ? cardEl.offsetWidth : stageEl.offsetWidth);
      const height = Math.max(1, cardEl ? cardEl.offsetHeight : stageEl.offsetHeight);

      let left = 0;
      let top = 0;
      if (cardEl && outerEl) {
        let cur: HTMLElement | null = cardEl;
        while (cur && cur !== outerEl) {
          left += cur.offsetLeft;
          top += cur.offsetTop;
          const next = cur.offsetParent as HTMLElement | null;
          if (!next || (!outerEl.contains(next) && next !== outerEl)) break;
          cur = next;
        }
      }

      const margin = Math.round(Math.min(220, Math.max(48, Math.max(width, height) * 0.22)));
      cardBoxRef.current = { left, top, width, height, margin };
      syncCanvasElementBox();

      if (webglReadyRef.current) {
        const cacheKey = `${uid}#${snapshotVersionRef.current}`;
        const cached = getCachedCardSnapshot(cacheKey, width, height);
        const dimKey = `${Math.round(width)}x${Math.round(height)}`;
        if (cached && rendererRef.current && !rendererRef.current.engine.lost) {
          if (snapshotDimKeyRef.current !== dimKey || !snapshotReadyRef.current) {
            rendererRef.current.engine.setCardImage(uid, cached);
            snapshotDimKeyRef.current = dimKey;
            if (!snapshotReadyRef.current) {
              snapshotReadyRef.current = true;
            }
            refreshDomOpacity();
          }
        } else {
          scheduleIdlePrewarm();
        }
      }
      kickDraw();
    };

    const syncStage = (v: number) => {
      const vh = Math.max(1, window.innerHeight);
      const rawV =
        (vh - (metricsRef.current.docTop - window.scrollY)) /
        (vh + Math.max(1, metricsRef.current.height));
      const { entryStart, entryEnd, exitStart, exitEnd } = metricsRef.current;

      if (
        shouldYieldStage(uid, rawV, entryStart, exitEnd) ||
        rawV < entryStart - 0.02 ||
        rawV > exitEnd + 0.02
      ) {
        cancelHideCanvasRaf();
        canvasPaintedRef.current = false;
        inViewRef.current = false;
        const clamped = clamp01(rawV);
        zoneRef.current = { edge: 1, dir: rawV >= 0.5 ? 1 : -1 };
        y.set(0);
        domOpacityMV.set(0);
        if (innerMotionRef.current) innerMotionRef.current.style.visibility = "hidden";
        if (canvasRef.current) canvasRef.current.style.opacity = "0";
        setStageCrumpleActive(uid, false);
        stopDrawLoop();
        if (Math.abs(v - clamped) > 0.002) {
          smoothProgress.jump(clamped);
        }
        return;
      }

      inViewRef.current = true;

      const zone = getZoneState(
        v,
        disableExit,
        entryEnd,
        exitStart,
        entryStart,
        exitEnd
      );
      zoneRef.current = zone;
      const { edge, dir } = zone;

      if (dir === 0 || edge <= 0.001) {
        y.set(0);
        if (outerMotionRef.current) {
          outerMotionRef.current.style.transform = "none";
          outerMotionRef.current.style.perspective = "none";
          outerMotionRef.current.style.willChange = "auto";
        }
        if (innerMotionRef.current) {
          innerMotionRef.current.style.transform = "none";
          innerMotionRef.current.style.willChange = "auto";
        }
      } else {
        const { docCenterY, viewportCenterY } = metricsRef.current;
        const currentCenterY = docCenterY - window.scrollY;
        const pullT = clamp01((edge - HANDOFF_EDGE) / 0.6);
        const pull = pullT * pullT * (3 - 2 * pullT);
        y.set((viewportCenterY - currentCenterY) * pull);
        if (outerMotionRef.current) {
          outerMotionRef.current.style.perspective = "1100px";
          outerMotionRef.current.style.willChange = "transform";
        }
        if (innerMotionRef.current) {
          innerMotionRef.current.style.willChange = "transform";
          innerMotionRef.current.style.transform = webglReadyRef.current
            ? "none"
            : `scale(${Math.max(0.08, 1 - Math.pow(edge, 1.2) * 0.92).toFixed(4)})`;
        }
      }

      const prevEdge = prevEdgeRef.current;
      prevEdgeRef.current = edge;
      const whiteActive = modeValue.get() >= 0.5;

      if (!jumpingRef.current) {
        if (prevEdge < 0.22 && edge >= 0.22) {
          playPaperCrumple(whiteActive ? "white" : "black", 0.85);
        } else if (whiteActive && prevEdge > 0.72 && edge <= 0.72) {
          playPaperCrumple("white", 0.9);
        }
      }

      if (
        webglReadyRef.current &&
        snapshotReadyRef.current &&
        edge > HANDOFF_EDGE &&
        edge < 0.985 &&
        !canvasPaintedRef.current
      ) {
        dirtyRef.current = true;
        drawPaperFrame(performance.now());
      } else {
        refreshDomOpacity();
        kickDraw();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !inViewRef.current) return;
      const stageEl = stageRef.current;
      if (!stageEl) return;
      const cardEl =
        stageEl.querySelector<HTMLElement>('[data-spatial-card="true"]') || stageEl;
      const r = cardEl.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      const reach = Math.max(r.width, r.height) * 0.45;
      const near =
        px > -reach &&
        py > -reach &&
        px < r.width + reach &&
        py < r.height + reach;
      const ptr = pointerRef.current;
      if (!near && !ptr.near) return;
      ptr.near = near;
      ptr.px = px;
      ptr.py = py;
      const curEdge = zoneRef.current.edge;
      if (curEdge > HANDOFF_EDGE && curEdge < 0.985) kickDraw();
    };

    measure();
    const initialV = smoothProgress.get();
    prevEdgeRef.current = getZoneState(
      initialV,
      disableExit,
      metricsRef.current.entryEnd,
      metricsRef.current.exitStart,
      metricsRef.current.entryStart,
      metricsRef.current.exitEnd
    ).edge;
    syncStage(initialV);

    const unsubscribeRaw = scrollYProgress.on("change", (rawV) => {
      if (jumpingRef.current) {
        smoothProgress.jump(rawV);
      } else {
        const vh = Math.max(1, window.innerHeight);
        const unbounded =
          (vh - (metricsRef.current.docTop - window.scrollY)) /
          (vh + Math.max(1, metricsRef.current.height));
        if (
          unbounded < metricsRef.current.entryStart - 0.02 ||
          unbounded > metricsRef.current.exitEnd + 0.02 ||
          Math.abs(rawV - smoothProgress.get()) > 0.3
        ) {
          smoothProgress.jump(clamp01(unbounded));
        }
      }
    });
    const unsubscribe = smoothProgress.on("change", syncStage);
    const unsubscribeMode = modeValue.on("change", () => kickDraw());
    const onResize = () => {
      measure();
      syncStage(smoothProgress.get());
    };
    const onSpatialJump = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      const active = Boolean(detail?.active);
      jumpingRef.current = active;
      measure();
      const rawV = scrollYProgress.get();
      prevEdgeRef.current = getZoneState(
        rawV,
        disableExit,
        metricsRef.current.entryEnd,
        metricsRef.current.exitStart,
        metricsRef.current.entryStart,
        metricsRef.current.exitEnd
      ).edge;
      smoothProgress.jump(rawV);
      syncStage(rawV);
    };
    const onWebglPainted = (e: Event) => {
      const targetCanvas = (e as CustomEvent<HTMLCanvasElement | undefined>).detail;
      if (!alive || !stageRef.current) return;
      if (targetCanvas && !stageRef.current.contains(targetCanvas)) return;
      snapshotDimKeyRef.current = "";
      void runSnapshot(true);
    };
    const onInvalidateStage = (e: Event) => {
      if (!alive || !stageRef.current) return;
      const detail = (e as CustomEvent<{ stageId?: string }>).detail;
      const targetId = detail?.stageId;
      if (
        targetId &&
        stageRef.current.id !== targetId &&
        !stageRef.current.querySelector(`#${CSS.escape(targetId)}`)
      ) {
        return;
      }
      snapshotVersionRef.current += 1;
      snapshotDimKeyRef.current = "";
      dirtyRef.current = true;
      scheduleIdlePrewarm();
    };
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("raghav:spatial-jump", onSpatialJump);
    window.addEventListener("raghav:webgl-painted", onWebglPainted);
    window.addEventListener("raghav:invalidate-stage", onInvalidateStage);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && stageRef.current) {
      resizeObserver = new ResizeObserver(() => {
        onResize();
      });
      resizeObserver.observe(stageRef.current);
      if (stageRef.current.parentElement) {
        resizeObserver.observe(stageRef.current.parentElement);
      }
    }

    let fontCancelled = false;
    void preloadSnapshotFonts().then(() => {
      if (!alive || fontCancelled) return;
      snapshotDimKeyRef.current = "";
      onResize();
      scheduleIdlePrewarm();
    });

    return () => {
      alive = false;
      setStageCrumpleActive(uid, false);
      stageRegistry.delete(uid);
      fontCancelled = true;
      kickDrawRef.current = null;
      cancelIdlePrewarm();
      cancelHideCanvasRaf();
      canvasPaintedRef.current = false;
      if (drawRafRef.current) {
        window.cancelAnimationFrame(drawRafRef.current);
        drawRafRef.current = 0;
      }
      unsubscribeRaw();
      unsubscribe();
      unsubscribeMode();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("raghav:spatial-jump", onSpatialJump);
      window.removeEventListener("raghav:webgl-painted", onWebglPainted);
      window.removeEventListener("raghav:invalidate-stage", onInvalidateStage);
      resizeObserver?.disconnect();
    };
  }, [
    scrollYProgress,
    smoothProgress,
    spatialActive,
    disableExit,
    modeValue,
    y,
    domOpacityMV,
    seed,
    uid,
    webglReady,
  ]);

  const pointerEvents = useTransform(smoothProgress, (v) =>
    getZoneState(
      v,
      disableExit,
      metricsRef.current.entryEnd,
      metricsRef.current.exitStart,
      metricsRef.current.entryStart,
      metricsRef.current.exitEnd
    ).edge > HANDOFF_EDGE
      ? "none"
      : "auto"
  );

  if (!spatialActive) {
    return <div>{children}</div>;
  }

  return (
    <div
      ref={stageRef}
      data-spatial-wrapper="true"
      data-spatial-disable-exit={disableExit ? "true" : undefined}
    >
      <motion.div
        ref={outerMotionRef}
        className="relative"
        style={{ y, pointerEvents: "none" }}
      >
        <motion.div
          ref={innerMotionRef}
          className="relative"
          style={{
            opacity: domOpacityMV,
            pointerEvents,
            transformOrigin: "center center",
          }}
        >
          {children}
        </motion.div>

        {webglReady && (
          <canvas
            ref={canvasRef}
            data-crumple-canvas="true"
            aria-hidden="true"
            className="pointer-events-none absolute z-30 block"
            style={{ opacity: 0 }}
          />
        )}
      </motion.div>
    </div>
  );
};

export default SpatialStage;
