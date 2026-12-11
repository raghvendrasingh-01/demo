import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import { useEffect, useRef } from "react";

import {
  About,
  Contact,
  Hero,
  Navbar,
  TargetCursor,
  Tech,
  Works,
  Arena,
  StarsCanvas,
} from "./components";
import SpatialHUD from "./components/layout/SpatialHUD";
import MobileNavBar from "./components/layout/MobileNavBar";
import SpatialStage from "./components/layout/SpatialStage";
import CommandPalette from "./components/layout/CommandPalette";
import SingularityPreloader from "./components/layout/SingularityPreloader";
import PerformanceGuard from "./components/layout/PerformanceGuard";
import SwipeToast from "./components/layout/SwipeToast";
import { config } from "./constants/config";
import {
  ExperienceProvider,
  useExperienceControls,
} from "./context/ExperienceContext";
import { playClickChime } from "./utils/sound";
import { getStageSnapTargets } from "./utils/spatialZones";

const findScrollableAncestor = (
  target: EventTarget | null,
  dy: number
): HTMLElement | null => {
  let el = target instanceof Element ? (target as HTMLElement) : null;
  while (el && el !== document.documentElement && el !== document.body) {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    if (
      (overflowY === "auto" ||
        overflowY === "scroll" ||
        overflowY === "overlay") &&
      el.scrollHeight > el.clientHeight + 1
    ) {
      const canScroll =
        dy < 0
          ? el.scrollTop > 0
          : el.scrollTop + el.clientHeight < el.scrollHeight - 1;
      if (canScroll) return el;
    }
    el = el.parentElement;
  }
  return null;
};

const HomeExperience = () => {
  const {
    classicView,
    prefersReducedMotion,
    isMobile,
    screenFocused,
    setScreenFocused,
    requestOpenTerminal,
    jumpToStage,
    toggleClassicView,
    toggleSound,
  } = useExperienceControls();
  const spatialEnabled = !classicView && !prefersReducedMotion && !isMobile;
  const pendingHeroActionRef = useRef<"focus" | "terminal" | null>(null);

  useEffect(() => {
    const onSpatialJump = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      if (detail?.active === false && pendingHeroActionRef.current) {
        const action = pendingHeroActionRef.current;
        pendingHeroActionRef.current = null;
        if (window.scrollY <= window.innerHeight * 0.45) {
          if (action === "focus") {
            setScreenFocused(true);
          } else {
            requestOpenTerminal();
          }
        }
      }
    };
    window.addEventListener("raghav:spatial-jump", onSpatialJump);
    return () => {
      window.removeEventListener("raghav:spatial-jump", onSpatialJump);
    };
  }, [setScreenFocused, requestOpenTerminal]);

  useEffect(() => {
    const triggerAtHero = (action: "focus" | "terminal") => {
      playClickChime();
      if (window.scrollY <= window.innerHeight * 0.35) {
        pendingHeroActionRef.current = null;
        if (action === "focus") {
          setScreenFocused((prev) => !prev);
        } else {
          requestOpenTerminal();
        }
        return;
      }
      pendingHeroActionRef.current = action;
      jumpToStage("hero");
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.repeat) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const isEditable = Boolean(
        target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.tagName === "SELECT" ||
            target.isContentEditable)
      );

      if (e.key === "Escape") {
        window.dispatchEvent(new CustomEvent("raghav:close-shortcuts"));
        if (document.querySelector('[aria-modal="true"]')) return;
        if (screenFocused) {
          e.preventDefault();
          if (isEditable) {
            target?.blur();
          }
          playClickChime();
          setScreenFocused(false);
        }
        return;
      }

      if (isEditable) return;

      if (e.key === "?") {
        e.preventDefault();
        playClickChime();
        window.dispatchEvent(new CustomEvent("raghav:toggle-shortcuts"));
        return;
      }

      if (document.querySelector('[aria-modal="true"]')) return;

      const key = e.key.toLowerCase();
      if (key === "f") {
        e.preventDefault();
        triggerAtHero("focus");
      } else if (key === "`") {
        e.preventDefault();
        triggerAtHero("terminal");
      } else if (key === "a" || key === "1") {
        e.preventDefault();
        pendingHeroActionRef.current = null;
        jumpToStage("about");
      } else if (key === "t" || key === "2") {
        e.preventDefault();
        pendingHeroActionRef.current = null;
        jumpToStage("tech");
      } else if (key === "p" || key === "3") {
        e.preventDefault();
        pendingHeroActionRef.current = null;
        jumpToStage("projects");
      } else if (key === "r" || key === "4") {
        e.preventDefault();
        pendingHeroActionRef.current = null;
        jumpToStage("arena");
      } else if (key === "c" || key === "5") {
        e.preventDefault();
        pendingHeroActionRef.current = null;
        jumpToStage("contact");
      } else if (key === "h" || key === "0") {
        e.preventDefault();
        pendingHeroActionRef.current = null;
        jumpToStage("hero");
      } else if (key === "v") {
        e.preventDefault();
        playClickChime();
        toggleClassicView();
      } else if (key === "m") {
        e.preventDefault();
        toggleSound();
      }
    };

    const onHeroAction = (e: Event) => {
      const action = (e as CustomEvent<{ action?: "focus" | "terminal" }>).detail
        ?.action;
      if (action === "focus" || action === "terminal") {
        triggerAtHero(action);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("raghav:hero-action", onHeroAction);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("raghav:hero-action", onHeroAction);
    };
  }, [
    screenFocused,
    setScreenFocused,
    requestOpenTerminal,
    jumpToStage,
    toggleClassicView,
    toggleSound,
  ]);

  useEffect(() => {
    if (prefersReducedMotion || isMobile) return;

    let wheelRaf = 0;
    let wheelActive = false;
    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let lastAppliedY = Math.round(window.scrollY);
    let lastWheelFrame = 0;

    let snapRaf = 0;
    let snapping = false;
    let snapDir: -1 | 0 | 1 = 0;
    let settleTimer = 0;
    let spatialJumping = false;
    let ignoreUntil = 0;

    let burstDy = 0;
    let burstStart = 0;
    let lastWheelAt = 0;
    let fastFlick = false;
    let fastFlickAt = 0;
    let lastDir: -1 | 0 | 1 = 0;
    let lockedSnapTarget: number | null = null;
    let lockedSnapUntil = 0;
    let samples: Array<{ t: number; y: number }> = [
      { t: performance.now(), y: window.scrollY },
    ];

    const canSnap = () =>
      !classicView &&
      !screenFocused &&
      window.innerWidth >= 768 &&
      !spatialJumping &&
      !document.querySelector('[aria-modal="true"]');

    const clearSettle = () => {
      if (settleTimer) {
        window.clearTimeout(settleTimer);
        settleTimer = 0;
      }
    };

    const stopWheel = () => {
      wheelActive = false;
      if (wheelRaf) {
        window.cancelAnimationFrame(wheelRaf);
        wheelRaf = 0;
      }
    };

    const stopSnap = () => {
      if (snapRaf) {
        window.cancelAnimationFrame(snapRaf);
        snapRaf = 0;
      }
      if (snapping) {
        snapping = false;
        snapDir = 0;
        ignoreUntil = performance.now() + 80;
      }
    };

    const pickDirectionalTarget = (fromY: number, dir: -1 | 0 | 1) => {
      const targets = getStageSnapTargets();
      if (targets.length === 0) return null;
      const onStage = targets.some(
        (t) =>
          Math.abs(fromY - t.y) <= 120 ||
          (fromY >= t.minFlatY && fromY <= t.maxFlatY)
      );
      if (onStage) return null;
      if (dir > 0) {
        return targets.find((t) => t.y > fromY) ?? null;
      }
      if (dir < 0) {
        return [...targets].reverse().find((t) => t.y < fromY) ?? null;
      }
      return null;
    };

    const startSnapGlide = (destY: number) => {
      stopWheel();
      stopSnap();
      const startY = window.scrollY;
      const dist = Math.abs(destY - startY);
      if (dist <= 4) return;
      snapping = true;
      snapDir = destY > startY ? 1 : -1;
      const startTime = performance.now();
      const duration = Math.min(600, Math.max(240, Math.round(dist * 0.45)));

      const step = (now: number) => {
        if (!snapping) return;
        const p = Math.min(1, Math.max(0, (now - startTime) / duration));
        const eased = 1 - Math.pow(1 - p, 4);
        window.scrollTo({
          top: Math.round(startY + (destY - startY) * eased),
          behavior: "auto",
        });
        if (p >= 1) {
          snapping = false;
          snapDir = 0;
          snapRaf = 0;
          ignoreUntil = performance.now() + 100;
          samples = [{ t: performance.now(), y: destY }];
          return;
        }
        snapRaf = window.requestAnimationFrame(step);
      };

      snapRaf = window.requestAnimationFrame(step);
    };

    const tryTrackpadSnap = () => {
      settleTimer = 0;
      if (!fastFlick || wheelActive || snapping || !canSnap()) {
        fastFlick = false;
        return;
      }
      fastFlick = false;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const y = window.scrollY;
      if (y <= 4 || y >= maxScroll - 24) return;
      const next = pickDirectionalTarget(y, lastDir);
      if (next) {
        startSnapGlide(next.y);
      }
    };

    const tickWheel = (now: number) => {
      if (!wheelActive) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastWheelFrame) / 1000));
      lastWheelFrame = now;
      const diff = targetY - currentY;
      if (Math.abs(diff) <= 0.5) {
        currentY = targetY;
        const snapped = Math.round(targetY);
        lastAppliedY = snapped;
        window.scrollTo({ top: snapped, behavior: "auto" });
        stopWheel();
        return;
      }
      currentY += diff * (1 - Math.exp(-11.5 * dt));
      const nextInt = Math.round(currentY);
      if (nextInt !== lastAppliedY) {
        lastAppliedY = nextInt;
        window.scrollTo({ top: nextInt, behavior: "auto" });
      }
      wheelRaf = window.requestAnimationFrame(tickWheel);
    };

    const onWheel = (e: WheelEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;

      const rawDy =
        e.deltaMode === 1
          ? e.deltaY * 32
          : e.deltaMode === 2
            ? e.deltaY * window.innerHeight
            : e.deltaY;
      if (rawDy === 0) return;

      const dir: -1 | 1 = rawDy > 0 ? 1 : -1;
      const now = performance.now();

      if (snapping) {
        if (dir !== snapDir || Math.abs(rawDy) >= 35) {
          stopSnap();
        } else {
          return;
        }
      }

      if (findScrollableAncestor(e.target, rawDy)) return;

      if (
        now - lastWheelAt > 95 ||
        now - burstStart > 200 ||
        (burstDy !== 0 && Math.sign(burstDy) !== dir)
      ) {
        burstDy = 0;
        burstStart = now;
        fastFlick = false;
      }
      lastWheelAt = now;
      burstDy += rawDy;
      lastDir = dir;

      const isFastBurst =
        Math.abs(burstDy) >= 520 &&
        (Math.abs(burstDy) * 1000) / Math.max(40, now - burstStart) >= 2600;
      if (isFastBurst) {
        fastFlick = true;
        fastFlickAt = now;
      }

      const isTrackpad =
        e.deltaMode === 0 && (Math.abs(e.deltaY) < 48 || !Number.isInteger(e.deltaY));
      if (isTrackpad) return;

      e.preventDefault();

      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      if (!wheelActive || Math.abs(window.scrollY - lastAppliedY) > 6) {
        currentY = window.scrollY;
        targetY = window.scrollY;
        lastAppliedY = Math.round(currentY);
      }

      if (
        lockedSnapTarget !== null &&
        now < lockedSnapUntil &&
        dir === lastDir
      ) {
        targetY = lockedSnapTarget;
      } else {
        lockedSnapTarget = null;
        const rawTarget = Math.min(maxScroll, Math.max(0, targetY + rawDy * 1.15));
        let nextTarget = rawTarget;

        if (isFastBurst && canSnap()) {
          const picked = pickDirectionalTarget(rawTarget, dir);
          if (picked) {
            nextTarget = picked.y;
            lockedSnapTarget = picked.y;
            lockedSnapUntil = now + 350;
            burstDy = 0;
            fastFlick = false;
          }
        }
        targetY = nextTarget;
      }

      if (!wheelActive) {
        wheelActive = true;
        lastWheelFrame = now;
        wheelRaf = window.requestAnimationFrame(tickWheel);
      }
    };

    const onScroll = () => {
      const now = performance.now();
      const y = window.scrollY;
      if (spatialJumping || snapping || wheelActive || now < ignoreUntil) {
        samples = [{ t: now, y }];
        return;
      }

      const prev = samples[samples.length - 1];
      if (prev && y !== prev.y) {
        lastDir = y > prev.y ? 1 : -1;
      }
      samples.push({ t: now, y });
      samples = samples.filter((s) => now - s.t <= 160);

      let currentSpeed = 0;
      if (samples.length >= 3) {
        const first = samples[0];
        const dt = now - first.t;
        if (dt >= 64) {
          const dist = Math.abs(y - first.y);
          currentSpeed = (dist * 1000) / dt;
          if (dist >= 180 && currentSpeed >= 2400) {
            fastFlick = true;
            fastFlickAt = now;
          }
        }
      }

      if (fastFlick && now - fastFlickAt > 250 && currentSpeed < 2400) {
        fastFlick = false;
        clearSettle();
        return;
      }

      if (
        fastFlick &&
        now - fastFlickAt >= 90 &&
        now - fastFlickAt <= 250 &&
        samples.length >= 2
      ) {
        const recent = samples[samples.length - 2];
        const rdt = now - recent.t;
        if (rdt >= 12) {
          const recentSpeed = (Math.abs(y - recent.y) * 1000) / rdt;
          if (recentSpeed < 200) {
            clearSettle();
            tryTrackpadSnap();
            return;
          }
        }
      }

      if (fastFlick) {
        clearSettle();
        settleTimer = window.setTimeout(tryTrackpadSnap, 65);
      }
    };

    const onSpatialJump = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      if (detail?.active) {
        spatialJumping = true;
        fastFlick = false;
        lockedSnapTarget = null;
        clearSettle();
        stopWheel();
        stopSnap();
      } else {
        spatialJumping = false;
        ignoreUntil = performance.now() + 100;
        samples = [{ t: performance.now(), y: window.scrollY }];
      }
    };

    const onInterrupt = () => {
      fastFlick = false;
      lockedSnapTarget = null;
      clearSettle();
      stopWheel();
      stopSnap();
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchstart", onInterrupt, { passive: true });
    window.addEventListener("keydown", onInterrupt, { passive: true });
    window.addEventListener("raghav:spatial-jump", onSpatialJump);

    return () => {
      clearSettle();
      stopWheel();
      stopSnap();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchstart", onInterrupt);
      window.removeEventListener("keydown", onInterrupt);
      window.removeEventListener("raghav:spatial-jump", onSpatialJump);
    };
  }, [classicView, prefersReducedMotion, isMobile, screenFocused]);

  return (
    <div className="bg-primary relative z-0 min-h-screen overflow-clip pb-24 md:pb-0">
      <TargetCursor
        disabled={screenFocused}
        spinDuration={classicView ? 0 : 2}
        hideDefaultCursor
        parallaxOn={spatialEnabled}
        cursorColor="#F5F0E6"
        cursorColorOnTarget="#FF7A1A"
        blendMode="difference"
      />
      <StarsCanvas
        mode="tunnel"
        className="pointer-events-none fixed inset-0 z-0 h-screen w-screen"
      />
      <Navbar />
      <SpatialHUD />
      <MobileNavBar />
      <SingularityPreloader />
      <PerformanceGuard />
      <SwipeToast />

      <main className="relative z-10">
        <Hero />
        {spatialEnabled && (
          <div className="pointer-events-none h-[44vh] w-full" aria-hidden="true" />
        )}
        <SpatialStage>
          <About />
        </SpatialStage>
        {spatialEnabled && (
          <div className="pointer-events-none h-[44vh] w-full" aria-hidden="true" />
        )}
        <SpatialStage>
          <Tech />
        </SpatialStage>
        {spatialEnabled && (
          <div className="pointer-events-none h-[44vh] w-full" aria-hidden="true" />
        )}
        <SpatialStage>
          <Works />
        </SpatialStage>
        {spatialEnabled && (
          <div className="pointer-events-none h-[44vh] w-full" aria-hidden="true" />
        )}
        <SpatialStage>
          <Arena />
        </SpatialStage>
        {spatialEnabled && (
          <div className="pointer-events-none h-[44vh] w-full" aria-hidden="true" />
        )}
        <SpatialStage>
          <Contact />
        </SpatialStage>
        {spatialEnabled && (
          <section
            id="singularity"
            aria-label="Full Black Hole Horizon"
            className="pointer-events-none relative h-[105vh] w-full"
          />
        )}
      </main>
    </div>
  );
};

const App = () => {
  useEffect(() => {
    if (document.title !== config.html.title) {
      document.title = config.html.title;
    }
  }, []);

  return (
    <BrowserRouter>
      <ExperienceProvider>
        <CommandPalette />
        <Routes>
          <Route path="/" element={<HomeExperience />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ExperienceProvider>
    </BrowserRouter>
  );
};

export default App;
