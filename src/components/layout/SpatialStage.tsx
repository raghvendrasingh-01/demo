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
import { captureCardSnapshot } from "../../utils/domSnapshot";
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
}

const stageRegistry = new Map<string, StageBoundsEntry>();

function shouldYieldStage(uid: string, rawV: number): boolean {
  const scrollY = typeof window !== "undefined" ? window.scrollY : 0;
  const vh = typeof window !== "undefined" ? Math.max(1, window.innerHeight) : 900;
  const myDist = Math.abs(clamp01(rawV) - 0.5);

  for (const entry of stageRegistry.values()) {
    if (entry.uid === uid) continue;
    const span = vh + Math.max(1, entry.height);
    const rectTop = entry.docTop - scrollY;
    const otherRawV = (vh - rectTop) / span;
    if (otherRawV > 0.001 && otherRawV < 0.999) {
      const otherDist = Math.abs(otherRawV - 0.5);
      if (
        (rawV <= 0.002 || rawV >= 0.998) ||
        (otherDist < myDist && otherRawV > 0.08 && otherRawV < 0.92)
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
  const [snapshotReady, setSnapshotReady] = useState(false);

  const webglReadyRef = useRef(false);
  const snapshotReadyRef = useRef(false);
  const capturingRef = useRef(false);
  const nearViewRef = useRef(false);

  const metricsRef = useRef({
    docTop: 0,
    docCenterY: 0,
    height: 1,
    viewportCenterY: 0,
    entryEnd: 0.36,
    exitStart: 0.64,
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
  const kickSnapRef = useRef<((forceReveal?: boolean) => void) | null>(null);
  const drawRafRef = useRef(0);
  const lastDrawTimeRef = useRef(0);
  const prevEdgeRef = useRef(0);
  const jumpingRef = useRef(false);

  const uid = useId();
  const seed = useMemo(() => hashSeed(uid), [uid]);

  const { classicView, prefersReducedMotion } = useExperienceControls();
  const singularityMode = useSingularityMode();
  const spatialActive = !classicView && !prefersReducedMotion;
  const isWhiteHole = singularityMode === "white";

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "end start"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 195,
    damping: 27,
    mass: 0.46,
  });

  const y = useMotionValue(0);
  const domOpacityMV = useMotionValue(1);
  const modeValue = useMotionValue(isWhiteHole ? 1 : 0);

  useEffect(() => {
    modeValue.set(isWhiteHole ? 1 : 0);
    dirtyRef.current = true;
  }, [isWhiteHole, modeValue]);

  // Shared 3D spherical WebGL2 paper renderer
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
      setWebglReady(false);
      setSnapshotReady(false);
    };
  }, [spatialActive, uid]);

  // Proactively pre-capture DOM snapshot within 850px before entering viewport
  useEffect(() => {
    if (!spatialActive || !stageRef.current || typeof IntersectionObserver === "undefined") {
      nearViewRef.current = true;
      inViewRef.current = true;
      return;
    }

    const activeObs = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        inViewRef.current = entry.isIntersecting;
        if (entry.isIntersecting) {
          kickDrawRef.current?.();
        }
      },
      { rootMargin: "220px 0px 220px 0px" }
    );

    const prefetchObs = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        nearViewRef.current = entry.isIntersecting;
        if (entry.isIntersecting && !snapshotReadyRef.current) {
          kickSnapRef.current?.(zoneRef.current.edge > HANDOFF_EDGE);
        }
      },
      { rootMargin: "1200px 0px 1200px 0px" }
    );

    activeObs.observe(stageRef.current);
    prefetchObs.observe(stageRef.current);
    return () => {
      activeObs.disconnect();
      prefetchObs.disconnect();
    };
  }, [spatialActive]);

  useEffect(() => {
    if (!spatialActive) {
      y.set(0);
      domOpacityMV.set(1);
      return;
    }

    let alive = true;
    let snapTimer = 0;
    let lastSnapAt = 0;

    const refreshDomOpacity = () => {
      const { edge } = zoneRef.current;
      const showSphere =
        webglReadyRef.current && snapshotReadyRef.current && edge > HANDOFF_EDGE;
      if (showSphere) {
        domOpacityMV.set(0);
        if (innerMotionRef.current) innerMotionRef.current.style.visibility = "hidden";
      } else {
        if (innerMotionRef.current) innerMotionRef.current.style.visibility = "visible";
        if (edge <= HANDOFF_EDGE) {
          domOpacityMV.set(1);
        } else {
          domOpacityMV.set(clamp01((0.92 - edge) / 0.16));
        }
      }
    };

    const runSnapshot = async (forceReveal = false) => {
      if (!alive || capturingRef.current) return;
      const handle = rendererRef.current;
      const stageEl = stageRef.current;
      if (!handle || handle.engine.lost || !stageEl) return;
      const cardEl =
        stageEl.querySelector<HTMLElement>('[data-spatial-card="true"]') || stageEl;
      if (cardEl.offsetWidth <= 2 || cardEl.offsetHeight <= 2) return;

      capturingRef.current = true;
      lastSnapAt = performance.now();
      try {
        const snap = await captureCardSnapshot(cardEl, forceReveal);
        if (!alive || !snap || !rendererRef.current || rendererRef.current.engine.lost) {
          return;
        }
        rendererRef.current.engine.setCardImage(uid, snap);
        if (!snapshotReadyRef.current) {
          snapshotReadyRef.current = true;
          setSnapshotReady(true);
        }
        refreshDomOpacity();
        kickDraw();
      } finally {
        capturingRef.current = false;
      }
    };

    const scheduleSnapshot = (delayMs = 260, forceReveal = false) => {
      if (snapTimer) window.clearTimeout(snapTimer);
      snapTimer = window.setTimeout(() => {
        snapTimer = 0;
        if (!alive) return;
        const { edge } = zoneRef.current;
        if (forceReveal || edge <= HANDOFF_EDGE || !snapshotReadyRef.current) {
          void runSnapshot(forceReveal || edge > HANDOFF_EDGE);
        }
      }, delayMs);
    };

    kickSnapRef.current = (forceReveal = false) => {
      void runSnapshot(forceReveal);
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

    const drawPaperFrame = (now: number) => {
      drawRafRef.current = 0;
      if (!alive || !inViewRef.current) return;

      const handle = rendererRef.current;
      const canvasEl = canvasRef.current;
      const box = cardBoxRef.current;
      if (!handle || handle.engine.lost || !canvasEl || box.width <= 1 || box.height <= 1) {
        return;
      }

      const { edge, dir } = zoneRef.current;
      const showSphere =
        snapshotReadyRef.current && edge > HANDOFF_EDGE && edge < 0.985;
      if (!showSphere) {
        canvasEl.style.opacity = "0";
        lastDrawTimeRef.current = 0;
        return;
      }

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
        const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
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
        canvasEl.style.opacity = "1";
        dirtyRef.current = false;
      }

      if ((busy || mapPending) && inViewRef.current) {
        drawRafRef.current = window.requestAnimationFrame(drawPaperFrame);
      } else {
        lastDrawTimeRef.current = 0;
      }
    };

    const kickDraw = () => {
      dirtyRef.current = true;
      if (!drawRafRef.current && alive && inViewRef.current) {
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
      nearViewRef.current = rect.bottom >= -1200 && rect.top <= viewportH + 1200;
      const docTop = rect.top + window.scrollY;
      metricsRef.current.docTop = docTop;
      metricsRef.current.height = Math.max(1, rect.height);
      metricsRef.current.docCenterY = docTop + rect.height * 0.5;
      metricsRef.current.viewportCenterY = viewportH * 0.5;
      stageRegistry.set(uid, {
        uid,
        docTop,
        docBottom: docTop + rect.height,
        height: Math.max(1, rect.height),
      });

      const bounds = computeStageZones(rect.height, viewportH, disableExit);
      metricsRef.current.entryEnd = bounds.entryEnd;
      metricsRef.current.exitStart = bounds.exitStart;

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
      if (nearViewRef.current && webglReadyRef.current) {
        scheduleSnapshot(140, !snapshotReadyRef.current && zoneRef.current.edge > HANDOFF_EDGE);
      }
      kickDraw();
    };

    const syncStage = (v: number) => {
      const vh = Math.max(1, window.innerHeight);
      const rawV =
        (vh - (metricsRef.current.docTop - window.scrollY)) /
        (vh + Math.max(1, metricsRef.current.height));

      if (shouldYieldStage(uid, rawV) || rawV < -0.025 || rawV > 1.025) {
        const clamped = clamp01(rawV);
        zoneRef.current = { edge: 1, dir: rawV >= 0.5 ? 1 : -1 };
        y.set(0);
        domOpacityMV.set(0);
        if (innerMotionRef.current) innerMotionRef.current.style.visibility = "hidden";
        if (canvasRef.current) canvasRef.current.style.opacity = "0";
        if (Math.abs(v - clamped) > 0.002) {
          smoothProgress.jump(clamped);
        }
        return;
      }

      const zone = getZoneState(
        v,
        disableExit,
        metricsRef.current.entryEnd,
        metricsRef.current.exitStart
      );
      zoneRef.current = zone;
      const { edge, dir } = zone;

      if (dir === 0 || edge <= 0.001) {
        y.set(0);
      } else {
        const { docCenterY, viewportCenterY } = metricsRef.current;
        const currentCenterY = docCenterY - window.scrollY;
        const pullT = clamp01((edge - HANDOFF_EDGE) / 0.6);
        const pull = pullT * pullT * (3 - 2 * pullT);
        y.set((viewportCenterY - currentCenterY) * pull);
      }

      const prevEdge = prevEdgeRef.current;
      prevEdgeRef.current = edge;
      const whiteActive = modeValue.get() >= 0.5;

      // Capture exact up-to-date DOM/Canvas frame the instant scrolling enters transition band
      if (
        prevEdge <= 0.002 &&
        edge > 0.002 &&
        edge <= HANDOFF_EDGE &&
        performance.now() - lastSnapAt > 120
      ) {
        void runSnapshot(false);
      }

      // When returning to flat resting state, refresh snapshot after reveal settles
      if (prevEdge > HANDOFF_EDGE && edge <= HANDOFF_EDGE) {
        scheduleSnapshot(420, false);
      }

      if (!jumpingRef.current) {
        if (prevEdge < 0.22 && edge >= 0.22) {
          playPaperCrumple(whiteActive ? "white" : "black", 0.85);
        } else if (whiteActive && prevEdge > 0.72 && edge <= 0.72) {
          playPaperCrumple("white", 0.9);
        }
      }

      refreshDomOpacity();
      kickDraw();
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
      if (zoneRef.current.edge > HANDOFF_EDGE) kickDraw();
    };

    const onInteractionUpdate = () => {
      if (zoneRef.current.edge <= HANDOFF_EDGE && inViewRef.current) {
        scheduleSnapshot(220, false);
      }
    };

    const stageNode = stageRef.current;
    stageNode?.addEventListener("click", onInteractionUpdate, { passive: true });
    stageNode?.addEventListener("input", onInteractionUpdate, { passive: true });
    stageNode?.addEventListener("pointerleave", onInteractionUpdate, { passive: true });

    // Periodically refresh flat visible cards so animated 3D canvases (Earth / Tech) stay current before scroll
    const periodicId = window.setInterval(() => {
      if (inViewRef.current && zoneRef.current.edge <= HANDOFF_EDGE && !document.hidden) {
        void runSnapshot(false);
      }
    }, 1000);

    measure();
    const initialV = smoothProgress.get();
    prevEdgeRef.current = getZoneState(
      initialV,
      disableExit,
      metricsRef.current.entryEnd,
      metricsRef.current.exitStart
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
        if (unbounded < -0.025 || unbounded > 1.025) {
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
        metricsRef.current.exitStart
      ).edge;
      smoothProgress.jump(rawV);
      syncStage(rawV);
    };
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("raghav:spatial-jump", onSpatialJump);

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
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!fontCancelled) {
          onResize();
          if (nearViewRef.current) scheduleSnapshot(120, false);
        }
      });
    }

    return () => {
      alive = false;
      stageRegistry.delete(uid);
      fontCancelled = true;
      kickDrawRef.current = null;
      kickSnapRef.current = null;
      if (snapTimer) window.clearTimeout(snapTimer);
      window.clearInterval(periodicId);
      if (drawRafRef.current) {
        window.cancelAnimationFrame(drawRafRef.current);
        drawRafRef.current = 0;
      }
      stageNode?.removeEventListener("click", onInteractionUpdate);
      stageNode?.removeEventListener("input", onInteractionUpdate);
      stageNode?.removeEventListener("pointerleave", onInteractionUpdate);
      unsubscribeRaw();
      unsubscribe();
      unsubscribeMode();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("raghav:spatial-jump", onSpatialJump);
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
    snapshotReady,
  ]);

  const fallbackScale = useTransform(smoothProgress, (v) => {
    if (webglReady && snapshotReady) return 1;
    const { edge, dir } = getZoneState(
      v,
      disableExit,
      metricsRef.current.entryEnd,
      metricsRef.current.exitStart
    );
    if (dir === 0) return 1;
    return Math.max(0.08, 1 - Math.pow(edge, 1.2) * 0.92);
  });

  const pointerEvents = useTransform(smoothProgress, (v) =>
    getZoneState(
      v,
      disableExit,
      metricsRef.current.entryEnd,
      metricsRef.current.exitStart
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
        className="relative will-change-transform"
        style={{ y, perspective: "1100px", pointerEvents: "none" }}
      >
        <motion.div
          ref={innerMotionRef}
          className="relative will-change-transform"
          style={{
            scale: fallbackScale,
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
