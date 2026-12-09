import { BrowserRouter, Routes, Route } from "react-router-dom";
import { lazy, Suspense, useEffect, useRef } from "react";

import {
  About,
  Contact,
  Hero,
  Navbar,
  TargetCursor,
  Tech,
  Works,
  StarsCanvas,
} from "./components";
import SpatialHUD from "./components/layout/SpatialHUD";
import SpatialStage from "./components/layout/SpatialStage";
import CommandPalette from "./components/layout/CommandPalette";
import SingularityPreloader from "./components/layout/SingularityPreloader";
import PerformanceGuard from "./components/layout/PerformanceGuard";
import { config } from "./constants/config";
import { AuthProvider } from "./context/AuthContext";
import {
  ExperienceProvider,
  useExperienceControls,
} from "./context/ExperienceContext";
import { playClickChime } from "./utils/sound";
import ProtectedRoute from "./components/ProtectedRoute";

const TaxCalculator = lazy(() => import("./pages/TaxCalculator"));
const Speed = lazy(() => import("./pages/Speed"));
const StudyPlanner = lazy(() => import("./pages/StudyPlanner"));
const GradeFlow = lazy(() => import("./pages/GradeFlow"));
const ResumeScreener = lazy(() => import("./pages/ResumeScreener"));
const Pulse = lazy(() => import("./pages/Pulse"));
const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));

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
    screenFocused,
    setScreenFocused,
    requestOpenTerminal,
    jumpToStage,
    toggleClassicView,
    toggleSound,
  } = useExperienceControls();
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
      } else if (key === "c" || key === "4") {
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
    if (prefersReducedMotion) return;

    let rafId = 0;
    let active = false;
    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let lastAppliedY = Math.round(window.scrollY);
    let lastTime = 0;

    const stop = () => {
      active = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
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
        stop();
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

      targetY = Math.min(maxScroll, Math.max(0, targetY + rawDy * 1.15));

      if (!active) {
        active = true;
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onSpatialJump = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      if (detail?.active) {
        stop();
      }
    };

    const onTouchInterrupt = () => {
      stop();
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("raghav:spatial-jump", onSpatialJump);
    window.addEventListener("touchstart", onTouchInterrupt, { passive: true });
    return () => {
      stop();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("raghav:spatial-jump", onSpatialJump);
      window.removeEventListener("touchstart", onTouchInterrupt);
    };
  }, [prefersReducedMotion]);

  return (
    <div className="bg-primary relative z-0 min-h-screen overflow-clip">
      <TargetCursor
        spinDuration={classicView ? 0 : 2}
        hideDefaultCursor
        parallaxOn={!classicView && !prefersReducedMotion}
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
      <SingularityPreloader />
      <PerformanceGuard />

      <div className="relative z-10">
        <Hero />
        {!classicView && !prefersReducedMotion && (
          <div className="pointer-events-none h-[60vh] w-full" aria-hidden="true" />
        )}
        <SpatialStage>
          <About />
        </SpatialStage>
        {!classicView && !prefersReducedMotion && (
          <div className="pointer-events-none h-[60vh] w-full" aria-hidden="true" />
        )}
        <SpatialStage>
          <Tech />
        </SpatialStage>
        {!classicView && !prefersReducedMotion && (
          <div className="pointer-events-none h-[60vh] w-full" aria-hidden="true" />
        )}
        <SpatialStage>
          <Works />
        </SpatialStage>
        {!classicView && !prefersReducedMotion && (
          <div className="pointer-events-none h-[60vh] w-full" aria-hidden="true" />
        )}
        <SpatialStage>
          <Contact />
        </SpatialStage>
        {!classicView && !prefersReducedMotion && (
          <section
            id="singularity"
            aria-label="Full Black Hole Horizon"
            className="pointer-events-none relative h-[78vh] w-full"
          />
        )}
      </div>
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
      <AuthProvider>
        <ExperienceProvider>
          <CommandPalette />
          <Suspense
            fallback={
              <div className="flex min-h-screen items-center justify-center gap-3 bg-[#09090B] font-mono text-xs uppercase tracking-widest text-[#E8B86D]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#FF7A1A]" />
                <span>Initializing Stage...</span>
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<HomeExperience />} />
              <Route path="/login" element={<Login />} />
              <Route path="/tax-calculator" element={<TaxCalculator />} />
              <Route path="/speed" element={<Speed />} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/study-planner"
                element={
                  <ProtectedRoute>
                    <StudyPlanner />
                  </ProtectedRoute>
                }
              />
              <Route path="/grade-flow" element={<GradeFlow />} />
              <Route path="/resume-screener" element={<ResumeScreener />} />
              <Route path="/pulse" element={<Pulse />} />
            </Routes>
          </Suspense>
        </ExperienceProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
