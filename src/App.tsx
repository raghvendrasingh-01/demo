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
  const wheelAnimatingRef = useRef(false);
  const onWheelSettledRef = useRef<(() => void) | null>(null);
  const classicViewRef = useRef(classicView);
  classicViewRef.current = classicView;
  const screenFocusedRef = useRef(screenFocused);
  screenFocusedRef.current = screenFocused;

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

    let rafId = 0;
    let active = false;
    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let lastAppliedY = Math.round(window.scrollY);
    let lastTime = 0;
    let lastSnappedAt = 0;
    let lastSnappedTarget = 0;
    let lastSnappedDir: -1 | 0 | 1 = 0;

    const stop = (finishedNaturally = false) => {
      active = false;
      wheelAnimatingRef.current = false;
      if (!finishedNaturally) {
        lastSnappedAt = 0;
      }
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (finishedNaturally) {
        onWheelSettledRef.current?.();
      }
    };

    const tick = (now: number) => {
      if (!active) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const diff = targetY - currentY;
      if (Math.abs(diff) <= 0.5) {
        currentY = targetY;
        const snapped = Math.round(targetY);
        lastAppliedY = snapped;
        window.scrollTo({ top: snapped, behavior: "auto" });
        stop(true);
        return;
      }

      const step = diff * (1 - Math.exp(-11.5 * dt));
      currentY += step;
      const nextInt = Math.round(currentY);
      if (nextInt !== lastAppliedY) {
        lastAppliedY = nextInt;
        window.scrollTo({ top: nextInt, behavior: "auto" });
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const onWheel = (e: WheelEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      if (e.deltaMode === 0 && (Math.abs(e.deltaY) < 48 || !Number.isInteger(e.deltaY))) {
        return;
      }

      const rawDy =
        e.deltaMode === 1
          ? e.deltaY * 32
          : e.deltaMode === 2
            ? e.deltaY * window.innerHeight
            : e.deltaY;

      if (findScrollableAncestor(e.target, rawDy)) return;

      e.preventDefault();

      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      if (!active || Math.abs(window.scrollY - lastAppliedY) > 6) {
        currentY = window.scrollY;
        targetY = window.scrollY;
        lastAppliedY = Math.round(currentY);
      }

      const now = performance.now();
      const rawDir: -1 | 0 | 1 = rawDy > 0 ? 1 : rawDy < 0 ? -1 : 0;

      if (
        lastSnappedAt > 0 &&
        now - lastSnappedAt <= 220 &&
        rawDir === lastSnappedDir
      ) {
        targetY = lastSnappedTarget;
      } else {
        const rawTarget = Math.min(
          maxScroll,
          Math.max(0, targetY + rawDy * 1.15)
        );
        let nextTarget = rawTarget;

        if (
          !classicViewRef.current &&
          !screenFocusedRef.current &&
          window.innerWidth >= 768
        ) {
          const isFastGesture =
            Math.abs(rawDy) >= 85 ||
            Math.abs(rawTarget - window.scrollY) > 220;
          if (isFastGesture) {
            const targets = getStageSnapTargets();
            const landsOnStage =
              rawTarget >= maxScroll - 24 ||
              targets.some(
                (t) =>
                  rawTarget >= t.minFlatY - 80 && rawTarget <= t.maxFlatY + 80
              );
            if (!landsOnStage && targets.length > 0) {
              if (rawDy > 0) {
                const ahead =
                  targets.find((t) => t.y > rawTarget) ??
                  targets.find((t) => t.y > window.scrollY);
                if (ahead) {
                  nextTarget = ahead.y;
                  lastSnappedAt = now;
                  lastSnappedTarget = ahead.y;
                  lastSnappedDir = 1;
                }
              } else if (rawDy < 0) {
                const behind =
                  [...targets].reverse().find((t) => t.y < rawTarget) ??
                  [...targets].reverse().find((t) => t.y < window.scrollY);
                if (behind) {
                  nextTarget = behind.y;
                  lastSnappedAt = now;
                  lastSnappedTarget = behind.y;
                  lastSnappedDir = -1;
                }
              }
            }
          }
        }

        targetY = nextTarget;
      }

      if (!active) {
        active = true;
        wheelAnimatingRef.current = true;
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onSpatialJump = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      if (detail?.active) {
        stop(false);
      }
    };

    const onTouchInterrupt = () => {
      stop(false);
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("raghav:spatial-jump", onSpatialJump);
    window.addEventListener("touchstart", onTouchInterrupt, { passive: true });
    return () => {
      stop(false);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("raghav:spatial-jump", onSpatialJump);
      window.removeEventListener("touchstart", onTouchInterrupt);
    };
  }, [prefersReducedMotion, isMobile]);

  useEffect(() => {
    if (
      classicView ||
      prefersReducedMotion ||
      isMobile ||
      screenFocused ||
      window.innerWidth < 768
    ) {
      return;
    }

    let settleTimer = 0;
    let snapRaf = 0;
    let snapping = false;
    let snapDir: -1 | 0 | 1 = 0;
    let spatialJumping = false;
    let ignoreProgrammaticUntil = 0;
    let fastScroll = false;
    let lastScrollAt = 0;
    let lastFastPeakAt = 0;
    let slowSinceAfterPause = 0;
    let lastDir: -1 | 0 | 1 = 0;
    let burstDy = 0;
    let burstStartAt = 0;
    let samples: Array<{ t: number; y: number }> = [
      { t: performance.now(), y: window.scrollY },
    ];

    const clearSettleTimer = () => {
      if (settleTimer) {
        window.clearTimeout(settleTimer);
        settleTimer = 0;
      }
    };

    const cancelSnapGlide = () => {
      if (snapRaf) {
        window.cancelAnimationFrame(snapRaf);
        snapRaf = 0;
      }
      snapDir = 0;
      if (snapping) {
        snapping = false;
        ignoreProgrammaticUntil = performance.now() + 80;
      }
    };

    const recordVelocity = (y: number, now: number) => {
      const gap = lastScrollAt ? now - lastScrollAt : 0;
      lastScrollAt = now;
      if (gap > 450) {
        slowSinceAfterPause = now;
      }

      const prev = samples[samples.length - 1];
      if (prev) {
        const dy = y - prev.y;
        if (dy > 0) lastDir = 1;
        else if (dy < 0) lastDir = -1;
      }
      if (!prev || y !== prev.y || now - prev.t > 32) {
        samples.push({ t: now, y });
      }
      samples = samples.filter((s) => now - s.t <= 250);

      let peakSpeed = 0;
      for (let i = 0; i < samples.length; i++) {
        for (let j = i + 1; j < samples.length; j++) {
          const dtMs = samples[j].t - samples[i].t;
          if (dtMs >= 16) {
            const speed =
              (Math.abs(samples[j].y - samples[i].y) * 1000) / dtMs;
            if (speed > peakSpeed) peakSpeed = speed;
          }
        }
      }

      if (peakSpeed > 750) {
        fastScroll = true;
        lastFastPeakAt = now;
        slowSinceAfterPause = 0;
      } else if (peakSpeed >= 320) {
        slowSinceAfterPause = 0;
      } else if (slowSinceAfterPause > 0 && now - slowSinceAfterPause > 200) {
        fastScroll = false;
      }

      let recentSpeed: number | null = null;
      for (let i = samples.length - 2; i >= 0; i--) {
        const dtMs = now - samples[i].t;
        if (dtMs >= 24) {
          recentSpeed = (Math.abs(y - samples[i].y) * 1000) / dtMs;
          if (dtMs >= 45) break;
        }
      }
      return recentSpeed;
    };

    const startSnapGlide = (targetY: number) => {
      cancelSnapGlide();
      const startY = window.scrollY;
      if (Math.abs(targetY - startY) <= 2) return;
      snapping = true;
      snapDir = targetY > startY ? 1 : -1;
      const startTime = performance.now();
      const duration = 380;

      const glide = (now: number) => {
        if (!snapping) return;
        const p = Math.min(1, Math.max(0, (now - startTime) / duration));
        const eased = 1 - Math.pow(1 - p, 3);
        window.scrollTo({
          top: Math.round(startY + (targetY - startY) * eased),
          behavior: "auto",
        });
        if (p >= 1) {
          snapping = false;
          snapDir = 0;
          snapRaf = 0;
          ignoreProgrammaticUntil = performance.now() + 80;
          samples = [{ t: performance.now(), y: targetY }];
          return;
        }
        snapRaf = window.requestAnimationFrame(glide);
      };

      snapRaf = window.requestAnimationFrame(glide);
    };

    const runSettle = () => {
      settleTimer = 0;
      if (
        window.innerWidth < 768 ||
        spatialJumping ||
        snapping ||
        wheelAnimatingRef.current ||
        Boolean(document.querySelector('[aria-modal="true"]'))
      ) {
        return;
      }

      if (!fastScroll) return;
      fastScroll = false;

      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const currentY = window.scrollY;
      if (currentY >= maxScroll - 24) return;

      const targets = getStageSnapTargets();
      if (targets.length === 0) return;

      const alreadyOnStage = targets.some(
        (t) =>
          Math.abs(currentY - t.y) <= 140 ||
          (currentY >= t.minFlatY && currentY <= t.maxFlatY)
      );
      if (alreadyOnStage) return;

      let dir = lastDir;
      if (dir === 0 && samples.length >= 2) {
        const diff = samples[samples.length - 1].y - samples[0].y;
        dir = diff > 0 ? 1 : diff < 0 ? -1 : 0;
      }

      if (dir > 0) {
        const directional = targets
          .filter((t) => t.y > currentY)
          .sort((a, b) => a.y - b.y);
        if (directional.length === 0) return;
        startSnapGlide(directional[0].y);
        return;
      }

      if (dir < 0) {
        const directional = targets
          .filter((t) => t.y < currentY)
          .sort((a, b) => b.y - a.y);
        if (directional.length === 0) return;
        startSnapGlide(directional[0].y);
        return;
      }

      const closest = targets.reduce((best, candidate) =>
        Math.abs(candidate.y - currentY) < Math.abs(best.y - currentY)
          ? candidate
          : best
      );

      startSnapGlide(closest.y);
    };

    const scheduleSettle = () => {
      clearSettleTimer();
      settleTimer = window.setTimeout(runSettle, 40);
    };

    onWheelSettledRef.current = () => {
      if (fastScroll) {
        clearSettleTimer();
        runSettle();
      }
    };

    const onWheelVelocity = (e: WheelEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.ctrlKey || e.metaKey) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;

      const rawDy =
        e.deltaMode === 1
          ? e.deltaY * 32
          : e.deltaMode === 2
            ? e.deltaY * window.innerHeight
            : e.deltaY;

      if (Math.abs(rawDy) === 0) return;

      if (snapping) {
        if (Math.sign(rawDy) !== snapDir || Math.abs(rawDy) >= 25) {
          cancelSnapGlide();
        } else {
          return;
        }
      }

      if (findScrollableAncestor(e.target, rawDy)) return;

      const now = performance.now();
      if (now - burstStartAt > 180 || Math.sign(rawDy) !== Math.sign(burstDy)) {
        burstDy = 0;
        burstStartAt = now;
      }
      burstDy += rawDy;

      lastDir = rawDy > 0 ? 1 : -1;

      if (Math.abs(rawDy) >= 85 || Math.abs(burstDy) >= 240) {
        fastScroll = true;
        lastFastPeakAt = now;
        slowSinceAfterPause = 0;
      }
    };

    const onScrollSnap = () => {
      const now = performance.now();
      if (spatialJumping || snapping || now < ignoreProgrammaticUntil) {
        samples = [{ t: now, y: window.scrollY }];
        return;
      }
      const recentSpeed = recordVelocity(window.scrollY, now);
      if (
        fastScroll &&
        !wheelAnimatingRef.current &&
        recentSpeed !== null &&
        recentSpeed < 240 &&
        now - lastFastPeakAt >= 60
      ) {
        const maxScroll = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight
        );
        const currentY = window.scrollY;
        if (currentY < maxScroll - 24) {
          const targets = getStageSnapTargets();
          const alreadyOnStage = targets.some(
            (t) =>
              Math.abs(currentY - t.y) <= 140 ||
              (currentY >= t.minFlatY && currentY <= t.maxFlatY)
          );
          if (!alreadyOnStage) {
            clearSettleTimer();
            runSettle();
            return;
          }
        }
      }
      scheduleSettle();
    };

    const onUserInterrupt = () => {
      cancelSnapGlide();
      clearSettleTimer();
    };

    const onSpatialJump = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      if (detail?.active) {
        spatialJumping = true;
        fastScroll = false;
        cancelSnapGlide();
        clearSettleTimer();
      } else {
        spatialJumping = false;
        ignoreProgrammaticUntil = performance.now() + 80;
        samples = [{ t: performance.now(), y: window.scrollY }];
      }
    };

    window.addEventListener("wheel", onWheelVelocity, { passive: true });
    window.addEventListener("scroll", onScrollSnap, { passive: true });
    window.addEventListener("touchstart", onUserInterrupt, { passive: true });
    window.addEventListener("keydown", onUserInterrupt, { passive: true });
    window.addEventListener("raghav:spatial-jump", onSpatialJump);

    return () => {
      onWheelSettledRef.current = null;
      clearSettleTimer();
      cancelSnapGlide();
      window.removeEventListener("wheel", onWheelVelocity);
      window.removeEventListener("scroll", onScrollSnap);
      window.removeEventListener("touchstart", onUserInterrupt);
      window.removeEventListener("keydown", onUserInterrupt);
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

      <main className="relative z-10">
        <Hero />
        {spatialEnabled && (
          <div className="pointer-events-none h-[60vh] w-full" aria-hidden="true" />
        )}
        <SpatialStage>
          <About />
        </SpatialStage>
        {spatialEnabled && (
          <div className="pointer-events-none h-[60vh] w-full" aria-hidden="true" />
        )}
        <SpatialStage>
          <Tech />
        </SpatialStage>
        {spatialEnabled && (
          <div className="pointer-events-none h-[60vh] w-full" aria-hidden="true" />
        )}
        <SpatialStage>
          <Works />
        </SpatialStage>
        {spatialEnabled && (
          <div className="pointer-events-none h-[60vh] w-full" aria-hidden="true" />
        )}
        <SpatialStage>
          <Arena />
        </SpatialStage>
        {spatialEnabled && (
          <div className="pointer-events-none h-[60vh] w-full" aria-hidden="true" />
        )}
        <SpatialStage>
          <Contact />
        </SpatialStage>
        {spatialEnabled && (
          <section
            id="singularity"
            aria-label="Full Black Hole Horizon"
            className="pointer-events-none relative h-[78vh] w-full"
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
