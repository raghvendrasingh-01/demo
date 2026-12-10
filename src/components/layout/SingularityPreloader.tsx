import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useProgress } from "@react-three/drei";

import { useExperienceControls } from "../../context/ExperienceContext";

let hasShownPreloader = false;

const isMobileViewport = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(max-width: 500px)").matches;

const GLYPH_INDICES = [0, 1, 2, 3] as const;

const getStageIndex = (progress: number) => {
  if (progress < 25) return 0;
  if (progress < 50) return 1;
  if (progress < 75) return 2;
  return 3;
};

const AMBER_STROKE = "#FF7A1A";
const GUIDE_STROKE = "rgba(232, 184, 109, 0.2)";
const AMBER_GLOW_STYLE = {
  filter: "drop-shadow(0 0 10px rgba(255, 122, 26, 0.55))",
};

const GRID_BG_STYLE = {
  backgroundImage:
    "linear-gradient(to right, rgba(232, 184, 109, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(232, 184, 109, 0.06) 1px, transparent 1px)",
  backgroundSize: "72px 72px",
};

const CircleGlyph = () => (
  <motion.svg
    key="glyph-circle"
    viewBox="0 0 100 100"
    className="h-[84px] w-[84px] overflow-visible"
    initial={{ opacity: 0, scale: 0.9 }}
    animate={{ opacity: 1, scale: 1, transition: { duration: 0.1 } }}
    exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.07 } }}
  >
    <circle
      cx="50"
      cy="50"
      r="30"
      stroke={GUIDE_STROKE}
      strokeWidth="1.2"
      fill="none"
    />
    <motion.g
      style={{ transformOrigin: "50px 50px" }}
      initial={{ rotate: -90, scale: 0.92 }}
      animate={{ rotate: 90, scale: [0.92, 1.04, 1] }}
      transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
    >
      <motion.circle
        cx="50"
        cy="50"
        r="30"
        stroke={AMBER_STROKE}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        style={AMBER_GLOW_STYLE}
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      />
    </motion.g>
    <motion.g
      style={{ transformOrigin: "50px 50px" }}
      initial={{ rotate: -90, opacity: 0.4 }}
      animate={{ rotate: 270, opacity: [0.4, 1, 0.9] }}
      transition={{ duration: 0.36, ease: "easeOut" }}
    >
      <circle
        cx="80"
        cy="50"
        r="3.1"
        fill="#F5F0E6"
        style={{ filter: "drop-shadow(0 0 8px rgba(245, 240, 230, 0.95))" }}
      />
    </motion.g>
  </motion.svg>
);

const TriangleGlyph = () => {
  const vertices: Array<[number, number]> = [
    [50, 17],
    [79, 67],
    [21, 67],
  ];
  return (
    <motion.svg
      key="glyph-triangle"
      viewBox="0 0 100 100"
      className="h-[84px] w-[84px] overflow-visible"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1, transition: { duration: 0.1 } }}
      exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.07 } }}
    >
      <path
        d="M 50 17 L 79 67 L 21 67 Z"
        stroke={GUIDE_STROKE}
        strokeWidth="1.2"
        strokeLinejoin="round"
        fill="none"
      />
      <motion.g
        style={{ transformOrigin: "50px 50px" }}
        initial={{ rotate: -32, scale: 0.84 }}
        animate={{ rotate: 0, scale: 1 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      >
        <motion.path
          d="M 50 17 L 79 67 L 21 67 Z"
          stroke={AMBER_STROKE}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          style={AMBER_GLOW_STYLE}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
        />
        {vertices.map(([vx, vy], idx) => (
          <motion.circle
            key={idx}
            cx={vx}
            cy={vy}
            r="2.6"
            fill="#FF7A1A"
            style={{
              transformOrigin: `${vx}px ${vy}px`,
              filter: "drop-shadow(0 0 6px rgba(255, 122, 26, 0.9))",
            }}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: [0, 1.45, 1], opacity: [0, 1, 0.9] }}
            transition={{ delay: 0.12 + idx * 0.04, duration: 0.2 }}
          />
        ))}
      </motion.g>
    </motion.svg>
  );
};

const StarGlyph = () => (
  <motion.svg
    key="glyph-star"
    viewBox="0 0 100 100"
    className="h-[84px] w-[84px] overflow-visible"
    initial={{ opacity: 0, scale: 0.9 }}
    animate={{ opacity: 1, scale: 1, transition: { duration: 0.1 } }}
    exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.07 } }}
  >
    <path
      d="M 50 17 L 57.9 39.1 L 81.4 39.8 L 62.8 54.2 L 69.4 76.7 L 50 63.5 L 30.6 76.7 L 37.2 54.2 L 18.6 39.8 L 42.1 39.1 Z"
      stroke={GUIDE_STROKE}
      strokeWidth="1.2"
      strokeLinejoin="round"
      fill="none"
    />
    <motion.g
      style={{ transformOrigin: "50px 50px" }}
      initial={{ rotate: -40, scale: 0.82 }}
      animate={{ rotate: 0, scale: [0.82, 1.08, 1] }}
      transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
    >
      <motion.path
        d="M 50 17 L 57.9 39.1 L 81.4 39.8 L 62.8 54.2 L 69.4 76.7 L 50 63.5 L 30.6 76.7 L 37.2 54.2 L 18.6 39.8 L 42.1 39.1 Z"
        stroke={AMBER_STROKE}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        style={AMBER_GLOW_STYLE}
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
      />
      <motion.g
        style={{ transformOrigin: "50px 50px" }}
        initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: [0.3, 1.15, 0.65], opacity: [0, 0.95, 0.35] }}
        transition={{ delay: 0.1, duration: 0.24, ease: "easeOut" }}
      >
        <line
          x1="50"
          y1="41"
          x2="50"
          y2="59"
          stroke="#F5F0E6"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <line
          x1="41"
          y1="50"
          x2="59"
          y2="50"
          stroke="#F5F0E6"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </motion.g>
    </motion.g>
  </motion.svg>
);

const UmbrellaGlyph = () => {
  const accentNodes: Array<[number, number]> = [
    [50, 15],
    [18, 52],
    [82, 52],
    [64, 74],
  ];
  const raindrops = [
    { x1: 23, y1: 18, x2: 19, y2: 26, delay: 0 },
    { x1: 77, y1: 16, x2: 73, y2: 24, delay: 0.1 },
    { x1: 84, y1: 31, x2: 80, y2: 39, delay: 0.2 },
  ];
  return (
    <motion.svg
      key="glyph-umbrella"
      viewBox="0 0 100 100"
      className="h-[84px] w-[84px] overflow-visible"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1, transition: { duration: 0.1 } }}
      exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.07 } }}
    >
      <path
        d="M 18 52 A 32 32 0 0 1 82 52 Q 74 44 66 52 Q 58 44 50 52 Q 42 44 34 52 Q 26 44 18 52 Z"
        stroke={GUIDE_STROKE}
        strokeWidth="1.2"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d="M 50 15 L 50 20 M 50 48 L 50 74 A 7 7 0 0 0 64 74"
        stroke={GUIDE_STROKE}
        strokeWidth="1.2"
        strokeLinecap="round"
        fill="none"
      />
      <motion.g
        style={{ transformOrigin: "50px 50px" }}
        initial={{ rotate: -28, scale: 0.82 }}
        animate={{ rotate: [0, 5, 0], scale: [0.82, 1.07, 1] }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      >
        <motion.g
          style={{ transformOrigin: "50px 44px" }}
          initial={{ scaleX: 0.65 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.path
            d="M 18 52 A 32 32 0 0 1 82 52 Q 74 44 66 52 Q 58 44 50 52 Q 42 44 34 52 Q 26 44 18 52 Z"
            stroke={AMBER_STROKE}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            style={AMBER_GLOW_STYLE}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
          />
        </motion.g>
        <motion.path
          d="M 50 15 L 50 20 M 50 48 L 50 74 A 7 7 0 0 0 64 74"
          stroke={AMBER_STROKE}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          style={AMBER_GLOW_STYLE}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.26, delay: 0.05, ease: "easeOut" }}
        />
        {accentNodes.map(([nx, ny], idx) => (
          <motion.circle
            key={idx}
            cx={nx}
            cy={ny}
            r="2.4"
            fill={idx === 0 ? "#F5F0E6" : "#FF7A1A"}
            style={{
              transformOrigin: `${nx}px ${ny}px`,
              filter:
                idx === 0
                  ? "drop-shadow(0 0 6px rgba(245, 240, 230, 0.9))"
                  : "drop-shadow(0 0 6px rgba(255, 122, 26, 0.9))",
            }}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: [0, 1.4, 1], opacity: [0, 1, 0.9] }}
            transition={{ delay: 0.14 + idx * 0.035, duration: 0.2 }}
          />
        ))}
      </motion.g>
      {raindrops.map((drop, idx) => (
        <motion.line
          key={idx}
          x1={drop.x1}
          y1={drop.y1}
          x2={drop.x2}
          y2={drop.y2}
          stroke="rgba(232, 184, 109, 0.7)"
          strokeWidth="1.4"
          strokeLinecap="round"
          initial={{ y: -6, opacity: 0 }}
          animate={{ y: [-6, 10], opacity: [0, 1, 0] }}
          transition={{
            duration: 0.4,
            delay: drop.delay,
            repeat: Infinity,
            ease: "linear",
          }}
        />
      ))}
    </motion.svg>
  );
};

const MiniGlyphIcon = ({
  index,
  active,
  completed,
}: {
  index: number;
  active: boolean;
  completed: boolean;
}) => {
  const stroke = active || completed ? "#FF7A1A" : "rgba(232, 184, 109, 0.35)";
  return (
    <motion.div
      animate={{ scale: active ? [1, 1.28, 1] : 1 }}
      transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
      className="flex h-6 w-6 items-center justify-center"
      style={
        active || completed
          ? { filter: "drop-shadow(0 0 6px rgba(255, 122, 26, 0.65))" }
          : undefined
      }
    >
      <svg viewBox="0 0 100 100" className="h-4 w-4 overflow-visible">
        {index === 0 && (
          <circle
            cx="50"
            cy="50"
            r="30"
            stroke={stroke}
            strokeWidth="6"
            fill="none"
          />
        )}
        {index === 1 && (
          <path
            d="M 50 17 L 79 67 L 21 67 Z"
            stroke={stroke}
            strokeWidth="6"
            strokeLinejoin="round"
            fill="none"
          />
        )}
        {index === 2 && (
          <path
            d="M 50 17 L 57.9 39.1 L 81.4 39.8 L 62.8 54.2 L 69.4 76.7 L 50 63.5 L 30.6 76.7 L 37.2 54.2 L 18.6 39.8 L 42.1 39.1 Z"
            stroke={stroke}
            strokeWidth="5.5"
            strokeLinejoin="round"
            fill="none"
          />
        )}
        {index === 3 && (
          <g>
            <path
              d="M 18 52 A 32 32 0 0 1 82 52 Q 74 44 66 52 Q 58 44 50 52 Q 42 44 34 52 Q 26 44 18 52 Z"
              stroke={stroke}
              strokeWidth="5.5"
              strokeLinejoin="round"
              fill="none"
            />
            <path
              d="M 50 48 L 50 74 A 7 7 0 0 0 64 74"
              stroke={stroke}
              strokeWidth="5.5"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        )}
      </svg>
    </motion.div>
  );
};

const SingularityPreloader = () => {
  const { classicView, prefersReducedMotion } = useExperienceControls();
  const { progress: gltfProgress } = useProgress();
  const gltfProgressRef = useRef(0);
  gltfProgressRef.current = gltfProgress;

  const [visible, setVisible] = useState(
    () =>
      typeof window !== "undefined" &&
      !prefersReducedMotion &&
      !classicView &&
      !isMobileViewport() &&
      !hasShownPreloader
  );
  const [splitting, setSplitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showSkip, setShowSkip] = useState(false);
  const finishRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (prefersReducedMotion || classicView || isMobileViewport()) {
      setVisible(false);
    }
  }, [prefersReducedMotion, classicView]);

  useEffect(() => {
    const win = window as unknown as { __raghavPreloaderDone?: boolean };
    if (!visible) {
      win.__raghavPreloaderDone = true;
      window.dispatchEvent(new CustomEvent("raghav:preloader-done"));
      return undefined;
    }

    win.__raghavPreloaderDone = false;
    let active = true;
    let rafId = 0;
    let exitBeatTimer = 0;
    let unmountTimer = 0;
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
      hasShownPreloader = true;
      setShowSkip(false);
      if (rafId) window.cancelAnimationFrame(rafId);
      maxShown = 100;
      setProgress(100);
      exitBeatTimer = window.setTimeout(() => {
        win.__raghavPreloaderDone = true;
        window.dispatchEvent(new CustomEvent("raghav:preloader-done"));
        setSplitting(true);
        unmountTimer = window.setTimeout(() => {
          setVisible(false);
        }, 920);
      }, 220);
    };

    finishRef.current = finish;

    const skipRevealTimer = window.setTimeout(() => {
      if (active) setShowSkip(true);
    }, 1500);

    const onEscapeKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        finish();
      }
    };

    window.addEventListener("keydown", onEscapeKey);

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

      if (elapsed >= 2400) {
        minElapsed = true;
      }

      if (minElapsed && fontsReady && desktopReady) {
        finish();
        return;
      }

      const timeRatio = Math.max(0, Math.min(1, elapsed / 2400));
      const assetRatio = desktopReady
        ? 1
        : Math.max(0, Math.min(1, gltfProgressRef.current / 100));
      const blendedRatio =
        fontsReady && desktopReady
          ? timeRatio
          : Math.min(0.97, Math.min(timeRatio, assetRatio * 0.72 + timeRatio * 0.28));

      smoothValue += (blendedRatio * 100 - smoothValue) * Math.min(1, dt * 26);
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
    }, 5500);

    rafId = window.requestAnimationFrame(tick);

    return () => {
      active = false;
      finishRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(skipRevealTimer);
      window.clearTimeout(hardCapTimer);
      window.clearTimeout(exitBeatTimer);
      window.clearTimeout(unmountTimer);
      window.removeEventListener("keydown", onEscapeKey);
      window.removeEventListener("raghav:hero-desktop-ready", onDesktopReady);
    };
  }, [visible]);

  if (!visible) return null;

  const stageIndex = getStageIndex(progress);

  return (
    <div
      role="status"
      aria-label="Loading portfolio"
      className="fixed inset-0 z-[70] overflow-hidden"
      style={{ pointerEvents: splitting ? "none" : "auto" }}
    >
      <motion.div
        initial={{ transform: "translate3d(0, 0%, 0)" }}
        animate={{
          transform: splitting
            ? "translate3d(0, -100%, 0)"
            : "translate3d(0, 0%, 0)",
        }}
        transition={{
          duration: 0.78,
          delay: splitting ? 0.08 : 0,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="absolute inset-x-0 top-0 h-1/2 overflow-hidden border-b border-[#E8B86D]/[0.08] bg-[#09090B]"
        style={{ ...GRID_BG_STYLE, willChange: "transform" }}
      >
        <div className="absolute left-6 top-6 flex items-start gap-2.5">
          <span className="h-3.5 w-3.5 border-l border-t border-[#E8B86D]/50" />
          <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#E8B86D]/80">
            SYS // BOOT
          </span>
        </div>

        <div className="absolute right-6 top-6 flex items-start gap-2.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#F5F0E6]/75">
            RAGHVENDRA SINGH
          </span>
          <span className="h-3.5 w-3.5 border-r border-t border-[#E8B86D]/50" />
        </div>
      </motion.div>

      <motion.div
        initial={{ transform: "translate3d(0, 0%, 0)" }}
        animate={{
          transform: splitting
            ? "translate3d(0, 100%, 0)"
            : "translate3d(0, 0%, 0)",
        }}
        transition={{
          duration: 0.78,
          delay: splitting ? 0.08 : 0,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden border-t border-[#E8B86D]/[0.08] bg-[#09090B]"
        style={{ ...GRID_BG_STYLE, willChange: "transform" }}
      >
        <div className="absolute bottom-6 left-6 flex items-end gap-2.5">
          <span className="h-3.5 w-3.5 border-b border-l border-[#E8B86D]/50" />
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#E8B86D]/75">
            3D DESKTOP + SINGULARITY
          </span>
        </div>

        <div className="absolute bottom-6 right-6 flex items-end gap-3">
          {showSkip && !splitting && (
            <button
              type="button"
              onClick={() => finishRef.current?.()}
              className="pointer-events-auto border border-[#E8B86D]/25 bg-[#121110]/90 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#B8B0A4] transition-colors hover:border-[#FF7A1A] hover:text-[#FF7A1A]"
            >
              SKIP INTRO [ESC]
            </button>
          )}
          <span className="h-3.5 w-3.5 border-b border-r border-[#E8B86D]/50" />
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 1, scale: 1 }}
        animate={{
          opacity: splitting ? 0 : 1,
          scale: splitting ? 1.06 : 1,
        }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none relative z-10 flex h-full w-full flex-col items-center justify-center px-6"
      >
        <div className="relative flex h-[140px] w-[140px] items-center justify-center rounded-full border border-[#E8B86D]/20 bg-[#121110]/70">
          <motion.svg
            viewBox="0 0 140 140"
            className="pointer-events-none absolute inset-0 h-full w-full"
            animate={{ rotate: 360 }}
            transition={{ duration: 16, repeat: Infinity, ease: "linear" }}
          >
            <circle
              cx="70"
              cy="70"
              r="65"
              stroke="rgba(232, 184, 109, 0.3)"
              strokeWidth="1"
              strokeDasharray="4 6"
              fill="none"
            />
          </motion.svg>

          <AnimatePresence mode="wait">
            {stageIndex === 0 && <CircleGlyph key="circle" />}
            {stageIndex === 1 && <TriangleGlyph key="triangle" />}
            {stageIndex === 2 && <StarGlyph key="star" />}
            {stageIndex === 3 && <UmbrellaGlyph key="umbrella" />}
          </AnimatePresence>
        </div>

        <div className="mt-5 flex items-center gap-3">
          {GLYPH_INDICES.map((idx) => (
            <MiniGlyphIcon
              key={idx}
              index={idx}
              active={stageIndex === idx}
              completed={stageIndex > idx || progress === 100}
            />
          ))}
        </div>

        <div className="font-display mt-4 text-4xl font-bold tabular-nums text-[#F5F0E6]">
          {String(progress).padStart(2, "0")}%
        </div>

        <div className="mt-4 h-[1px] w-64 overflow-hidden bg-[#E8B86D]/20">
          <div
            className="h-full bg-[#FF7A1A] transition-[width] duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>
      </motion.div>
    </div>
  );
};

export default SingularityPreloader;
