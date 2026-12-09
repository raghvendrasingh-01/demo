import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { useExperienceControls } from "../../context/ExperienceContext";

const PRELOADER_KEY = "raghav:preloader-seen";

const SingularityPreloader = () => {
  const { classicView, prefersReducedMotion } = useExperienceControls();
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    if (prefersReducedMotion || classicView) return false;
    try {
      return window.sessionStorage.getItem(PRELOADER_KEY) !== "1";
    } catch {
      return true;
    }
  });
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion || classicView) {
      setVisible(false);
    }
  }, [prefersReducedMotion, classicView]);

  useEffect(() => {
    if (!visible) return undefined;

    let active = true;
    let rafId = 0;
    let fontsReady = false;
    let minElapsed = false;
    let startTime = 0;

    const finish = () => {
      if (!active) return;
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      setProgress(100);
      try {
        window.sessionStorage.setItem(PRELOADER_KEY, "1");
      } catch {
      }
      window.setTimeout(() => {
        setVisible(false);
      }, 60);
    };

    const tick = (now: number) => {
      if (!active) return;
      if (!startTime) startTime = now;
      const elapsed = Math.max(0, now - startTime);
      const ratio = Math.max(0, Math.min(1, elapsed / 650));
      const eased = 1 - Math.pow(1 - ratio, 3);
      const next = Math.max(0, Math.min(100, Math.round(eased * (fontsReady ? 100 : 94))));
      setProgress(next);

      if (elapsed >= 650) {
        minElapsed = true;
      }
      if (minElapsed && fontsReady) {
        finish();
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          if (!active) return;
          fontsReady = true;
          if (minElapsed) finish();
        })
        .catch(() => {
          if (!active) return;
          fontsReady = true;
        });
    } else {
      fontsReady = true;
    }

    const hardCapTimer = window.setTimeout(() => {
      fontsReady = true;
      minElapsed = true;
      finish();
    }, 1100);

    rafId = window.requestAnimationFrame(tick);

    return () => {
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(hardCapTimer);
    };
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="singularity-preloader"
          aria-hidden="true"
          initial={{ opacity: 1, scale: 1 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.03, pointerEvents: "none" }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#09090B]"
          style={{ pointerEvents: "auto" }}
        >
          <div className="font-mono text-[11px] uppercase tracking-[0.28em] text-[#E8B86D]">
            RAGHVENDRA SINGH // SINGULARITY
          </div>

          <div className="font-display mt-4 text-4xl font-bold tabular-nums text-[#F5F0E6]">
            {String(progress).padStart(2, "0")}%
          </div>

          <div className="mt-5 h-[1px] w-56 overflow-hidden bg-[#E8B86D]/20">
            <div
              className="h-full bg-[#FF7A1A] transition-[width] duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SingularityPreloader;
