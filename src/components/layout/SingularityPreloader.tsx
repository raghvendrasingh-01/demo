import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useProgress } from "@react-three/drei";

import { useExperienceControls } from "../../context/ExperienceContext";

const PRELOADER_KEY = "raghav:preloader-seen";

const isMobileViewport = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(max-width: 500px)").matches;

const SingularityPreloader = () => {
  const { classicView, prefersReducedMotion } = useExperienceControls();
  const { progress: gltfProgress } = useProgress();
  const gltfProgressRef = useRef(0);
  gltfProgressRef.current = gltfProgress;

  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    if (prefersReducedMotion || classicView || isMobileViewport()) return false;
    try {
      return window.sessionStorage.getItem(PRELOADER_KEY) !== "1";
    } catch {
      return true;
    }
  });
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion || classicView || isMobileViewport()) {
      setVisible(false);
    }
  }, [prefersReducedMotion, classicView]);

  useEffect(() => {
    if (!visible) return undefined;

    let active = true;
    let rafId = 0;
    let fontsReady = false;
    let desktopReady = Boolean(
      (window as unknown as { __raghavHeroReady?: boolean }).__raghavHeroReady
    );
    let minElapsed = false;
    let startTime = 0;
    let lastTick = 0;
    let smoothValue = 0;
    let maxShown = 0;

    const finish = () => {
      if (!active) return;
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      maxShown = 100;
      setProgress(100);
      try {
        window.sessionStorage.setItem(PRELOADER_KEY, "1");
      } catch {
      }
      window.setTimeout(() => {
        setVisible(false);
      }, 60);
    };

    const onDesktopReady = () => {
      if (!active) return;
      desktopReady = true;
      if (minElapsed && fontsReady) {
        finish();
      }
    };

    window.addEventListener("raghav:hero-desktop-ready", onDesktopReady);

    const tick = (now: number) => {
      if (!active) return;
      if (!startTime) {
        startTime = now;
        lastTick = now;
      }
      const elapsed = Math.max(0, now - startTime);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTick) / 1000));
      lastTick = now;

      if (elapsed >= 500) {
        minElapsed = true;
      }

      if (minElapsed && fontsReady && desktopReady) {
        finish();
        return;
      }

      const timeRatio = Math.max(0, Math.min(1, elapsed / 500));
      const timeEased = 1 - Math.pow(1 - timeRatio, 3);
      const assetRatio = desktopReady
        ? 1
        : Math.max(0, Math.min(1, gltfProgressRef.current / 100));
      const blended =
        fontsReady && desktopReady
          ? 99
          : Math.min(97, (assetRatio * 0.7 + timeEased * 0.3) * 100);

      smoothValue += (blended - smoothValue) * Math.min(1, dt * 12);
      const rounded = Math.max(0, Math.min(99, Math.round(smoothValue)));
      if (rounded > maxShown) {
        maxShown = rounded;
        setProgress(rounded);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          if (!active) return;
          fontsReady = true;
          if (minElapsed && desktopReady) finish();
        })
        .catch(() => {
          if (!active) return;
          fontsReady = true;
          if (minElapsed && desktopReady) finish();
        });
    } else {
      fontsReady = true;
    }

    const hardCapTimer = window.setTimeout(() => {
      fontsReady = true;
      desktopReady = true;
      minElapsed = true;
      finish();
    }, 4500);

    rafId = window.requestAnimationFrame(tick);

    return () => {
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(hardCapTimer);
      window.removeEventListener("raghav:hero-desktop-ready", onDesktopReady);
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
