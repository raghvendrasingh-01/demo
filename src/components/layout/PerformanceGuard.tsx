import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { useExperienceControls } from "../../context/ExperienceContext";
import { playClickChime, playHoverTick } from "../../utils/sound";

const PERF_DISMISSED_KEY = "raghav:perf-dismissed";

const PerformanceGuard = () => {
  const { classicView, prefersReducedMotion, setClassicView } =
    useExperienceControls();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (classicView || prefersReducedMotion) {
      setVisible(false);
      return undefined;
    }

    try {
      if (window.sessionStorage.getItem(PERF_DISMISSED_KEY) === "1") {
        return undefined;
      }
    } catch {
    }

    let active = true;
    let rafId = 0;
    let windowStart = 0;
    let frames = 0;
    let lowFpsDuration = 0;
    let lastSample = 0;

    const triggerBanner = () => {
      if (!active) return;
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      setVisible(true);
    };

    const onWebglDegraded = () => {
      triggerBanner();
    };

    window.addEventListener("raghav:webgl-degraded", onWebglDegraded);

    const sample = (now: number) => {
      if (!active) return;
      if (document.hidden) {
        windowStart = 0;
        frames = 0;
        lowFpsDuration = 0;
        lastSample = now;
        rafId = window.requestAnimationFrame(sample);
        return;
      }

      if (!windowStart) {
        windowStart = now;
        lastSample = now;
        frames = 0;
      } else {
        frames += 1;
        const elapsed = now - windowStart;
        if (elapsed >= 500) {
          const fps = (frames * 1000) / elapsed;
          const stepMs = now - lastSample;
          if (fps < 20) {
            lowFpsDuration += stepMs;
            if (lowFpsDuration >= 3500) {
              triggerBanner();
              return;
            }
          } else {
            lowFpsDuration = 0;
          }
          windowStart = now;
          frames = 0;
          lastSample = now;
        }
      }

      rafId = window.requestAnimationFrame(sample);
    };

    const armTimer = window.setTimeout(() => {
      if (!active) return;
      rafId = window.requestAnimationFrame(sample);
    }, 2500);

    return () => {
      active = false;
      window.clearTimeout(armTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("raghav:webgl-degraded", onWebglDegraded);
    };
  }, [classicView, prefersReducedMotion]);

  const handleSwitchClassic = () => {
    playClickChime();
    setClassicView(true);
    setVisible(false);
  };

  const handleKeep3D = () => {
    playClickChime();
    try {
      window.sessionStorage.setItem(PERF_DISMISSED_KEY, "1");
    } catch {
    }
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="performance-guard-banner"
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.2 }}
          className="fixed bottom-5 left-5 z-50 max-w-sm rounded-xl border border-[#FF7A1A]/50 bg-[#121110]/95 p-4 shadow-2xl backdrop-blur-md"
        >
          <p className="font-mono text-xs leading-relaxed text-[#F5F0E6]">
            Heavy 3D load detected. Switch to Classic View for smoother
            scrolling?
          </p>
          <div className="mt-3 flex items-center gap-2.5">
            <button
              type="button"
              data-cursor-label="Switch"
              onMouseEnter={() => playHoverTick()}
              onClick={handleSwitchClassic}
              className="cursor-target rounded-lg bg-[#FF7A1A] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#09090B] transition hover:bg-[#ff8f3d]"
            >
              Switch to Classic
            </button>
            <button
              type="button"
              data-cursor-label="Dismiss"
              onMouseEnter={() => playHoverTick()}
              onClick={handleKeep3D}
              className="cursor-target rounded-lg border border-[#E8B86D]/25 bg-[#0E0D0C] px-3 py-1.5 font-mono text-[11px] font-medium text-[#B8B0A4] transition hover:border-[#FF7A1A] hover:text-[#F5F0E6]"
            >
              Keep 3D
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default PerformanceGuard;
