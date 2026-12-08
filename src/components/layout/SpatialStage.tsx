import { useEffect, useId, useRef, type ReactNode } from "react";
import { motion, useMotionValue, useScroll, useTransform } from "framer-motion";
import { useExperience } from "../../context/ExperienceContext";

interface SpatialStageProps {
  children: ReactNode;
}

const getEdgeProgress = (v: number): number => {
  if (v < 0.18) {
    return Math.min(1, Math.max(0, (0.18 - v) / 0.18));
  }
  if (v > 0.65) {
    return Math.min(1, Math.max(0, (v - 0.65) / 0.35));
  }
  return 0;
};

const SpatialStage = ({ children }: SpatialStageProps) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const displacementRef = useRef<SVGFEDisplacementMapElement>(null);
  const uid = useId();
  const filterId = `singularity-warp-${uid.replace(/:/g, "")}`;

  const { classicView, prefersReducedMotion, singularityMode } = useExperience();
  const spatialActive = !classicView && !prefersReducedMotion;

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "end start"],
  });

  // Track singularityMode in a MotionValue so filter updates immediately on direction flip.
  const modeValue = useMotionValue(singularityMode === "white" ? 1 : 0);
  useEffect(() => {
    modeValue.set(singularityMode === "white" ? 1 : 0);
  }, [singularityMode, modeValue]);

  // Update SVG displacement scale imperatively on scroll without triggering React re-renders.
  useEffect(() => {
    if (!spatialActive) return;

    const updateDisplacement = (v: number) => {
      const el = displacementRef.current;
      if (!el) return;
      const edge = getEdgeProgress(v);
      const nextScale = edge > 0 ? Math.round(edge * 280) / 10 : 0;
      el.setAttribute("scale", String(nextScale));
    };

    updateDisplacement(scrollYProgress.get());
    return scrollYProgress.on("change", updateDisplacement);
  }, [scrollYProgress, spatialActive]);

  // Pulls outgoing sections downward toward screen center (where the Black Hole sits)
  // while stretching, twisting, and pinching them into the event horizon.
  const y = useTransform(
    scrollYProgress,
    [0, 0.18, 0.65, 1],
    [80, 0, 0, 240]
  );
  const scaleX = useTransform(
    scrollYProgress,
    [0, 0.18, 0.65, 1],
    [0.15, 1, 1, 0.12]
  );
  const scaleY = useTransform(
    scrollYProgress,
    [0, 0.18, 0.65, 0.82, 1],
    [1.25, 1, 1, 1.38, 0.04]
  );
  const rotateZ = useTransform(
    scrollYProgress,
    [0, 0.18, 0.65, 1],
    [14, 0, 0, -22]
  );
  const skewX = useTransform(
    scrollYProgress,
    [0, 0.18, 0.65, 1],
    [-10, 0, 0, 14]
  );
  const clipPath = useTransform(
    scrollYProgress,
    [0, 0.18, 0.65, 1],
    [
      "circle(15% at 50% 50%)",
      "circle(150% at 50% 50%)",
      "circle(150% at 50% 50%)",
      "circle(0% at 50% 50%)",
    ]
  );
  const opacity = useTransform(
    scrollYProgress,
    [0, 0.15, 0.65, 0.9, 1],
    [0, 1, 1, 1, 0]
  );

  // Direction-aware filter: sharp ("none") in [0.18, 0.65], dark gravitational blur
  // during Black Hole absorption, and bright cyan-white flash on White Hole ejection.
  const filter = useTransform<number, string>(
    [scrollYProgress, modeValue],
    ([v, isWhite]) => {
      const edge = getEdgeProgress(v);
      if (edge <= 0.001) {
        return "none";
      }

      if (isWhite >= 0.5) {
        const brightness = (1 + 1.1 * edge).toFixed(3);
        const contrast = (1 + 0.15 * edge).toFixed(3);
        const shadowBlur = (28 * edge).toFixed(1);
        const shadowAlpha = (0.55 * edge).toFixed(3);
        return `url(#${filterId}) brightness(${brightness}) contrast(${contrast}) drop-shadow(0 0 ${shadowBlur}px rgba(0, 206, 168, ${shadowAlpha}))`;
      }

      const blurPx = (10 * edge).toFixed(2);
      const brightness = (1 - 0.85 * edge).toFixed(3);
      return `url(#${filterId}) blur(${blurPx}px) brightness(${brightness})`;
    }
  );

  if (!spatialActive) {
    return <div>{children}</div>;
  }

  return (
    <div ref={stageRef} style={{ perspective: "1200px" }}>
      <svg aria-hidden="true" className="pointer-events-none fixed h-0 w-0">
        <defs>
          <filter
            id={filterId}
            x="-15%"
            y="-15%"
            width="130%"
            height="130%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.015 0.035"
              numOctaves={1}
              seed={3}
              result="warpNoise"
            />
            <feDisplacementMap
              ref={displacementRef}
              in="SourceGraphic"
              in2="warpNoise"
              scale={0}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <motion.div
        style={{
          y,
          scaleX,
          scaleY,
          rotateZ,
          skewX,
          clipPath,
          opacity,
          filter,
          transformOrigin: "center center",
        }}
      >
        {children}
      </motion.div>
    </div>
  );
};

export default SpatialStage;
