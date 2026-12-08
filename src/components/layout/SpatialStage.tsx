import { useEffect, useId, useMemo, useRef, type ReactNode } from "react";
import { motion, useMotionValue, useScroll, useTransform } from "framer-motion";
import { useExperience } from "../../context/ExperienceContext";
import { playPaperCrumple } from "../../utils/sound";

interface SpatialStageProps {
  children: ReactNode;
  disableExit?: boolean;
}

interface ZoneState {
  edge: number;
  dir: -1 | 0 | 1;
}

const ENTRY_END = 0.2;
const EXIT_START = 0.62;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

const getZoneState = (v: number, disableExit: boolean): ZoneState => {
  if (v < ENTRY_END) {
    return {
      edge: clamp01((ENTRY_END - v) / ENTRY_END),
      dir: -1,
    };
  }
  if (!disableExit && v > EXIT_START) {
    return {
      edge: clamp01((v - EXIT_START) / (1 - EXIT_START)),
      dir: 1,
    };
  }
  return { edge: 0, dir: 0 };
};

const hashSeed = (input: string): number => {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) % 97) + 3;
};

const BASE_PERIMETER: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [25, 0],
  [50, 0],
  [75, 0],
  [100, 0],
  [100, 25],
  [100, 50],
  [100, 75],
  [100, 100],
  [75, 100],
  [50, 100],
  [25, 100],
  [0, 100],
  [0, 75],
  [0, 50],
  [0, 25],
];

const buildCrumplePolygon = (
  edge: number,
  dir: -1 | 0 | 1,
  isWhite: number,
  seed: number
): string => {
  if (edge <= 0.001 || dir === 0) {
    return "none";
  }

  const crush = Math.pow(edge, 1.16);
  const midCrinkle = Math.sin(edge * Math.PI);
  const twistSign = isWhite >= 0.5 ? -1 : 1;
  const swirl = twistSign * dir * Math.pow(edge, 1.35) * 0.78;
  const cosS = Math.cos(swirl);
  const sinS = Math.sin(swirl);

  const points = BASE_PERIMETER.map(([bx, by], i) => {
    const dx = bx - 50;
    const dy = by - 50;
    const isCorner = i % 4 === 0;
    const waveA = Math.sin(i * 2.41 + seed * 0.73);
    const waveB = Math.cos(i * 3.17 + seed * 1.19);

    const cornerFold = isCorner ? 0.14 * midCrinkle : 0;
    const jagOffset = (0.16 * waveA + 0.09 * waveB) * midCrinkle;
    const localProgress = clamp01(crush + cornerFold + jagOffset * 0.55);
    const radialScale = Math.max(0.015, 1 - localProgress * 0.975);

    const rx = (dx * cosS - dy * sinS) * radialScale;
    const ry = (dx * sinS + dy * cosS) * radialScale;

    const crinkleShiftX = waveB * 9.5 * midCrinkle * (1 - edge * 0.55);
    const crinkleShiftY = waveA * 8.5 * midCrinkle * (1 - edge * 0.55);

    const px = Math.min(100, Math.max(0, 50 + rx + crinkleShiftX));
    const py = Math.min(100, Math.max(0, 50 + ry + crinkleShiftY));
    return `${px.toFixed(2)}% ${py.toFixed(2)}%`;
  });

  return `polygon(${points.join(", ")})`;
};

const CREASE_FACETS: ReadonlyArray<{
  points: string;
  tone: "dark" | "mid" | "light";
}> = [
  { points: "0,0 38,0 24,34", tone: "dark" },
  { points: "38,0 74,0 52,28 24,34", tone: "light" },
  { points: "74,0 100,0 100,32 52,28", tone: "dark" },
  { points: "0,0 24,34 0,58", tone: "mid" },
  { points: "24,34 52,28 46,62 18,64", tone: "dark" },
  { points: "52,28 100,32 76,60 46,62", tone: "mid" },
  { points: "100,32 100,72 76,60", tone: "light" },
  { points: "0,58 24,34 18,64 0,100", tone: "light" },
  { points: "18,64 46,62 34,100 0,100", tone: "dark" },
  { points: "46,62 76,60 66,100 34,100", tone: "light" },
  { points: "76,60 100,72 100,100 66,100", tone: "dark" },
];

const CREASE_RIDGES: ReadonlyArray<string> = [
  "0,0 24,34 52,28 100,32",
  "38,0 24,34 18,64 34,100",
  "74,0 52,28 46,62 66,100",
  "0,58 18,64 46,62 76,60 100,72",
  "24,34 46,62 76,60 100,100",
];

const SpatialStage = ({
  children,
  disableExit = false,
}: SpatialStageProps) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const displacementRef = useRef<SVGFEDisplacementMapElement>(null);
  const prevEdgeRef = useRef(0);
  const uid = useId();
  const cleanUid = uid.replace(/:/g, "");
  const filterId = `paper-crumple-${cleanUid}`;
  const seed = useMemo(() => hashSeed(cleanUid), [cleanUid]);
  const axisSign = seed % 2 === 0 ? 1 : -1;

  const { classicView, prefersReducedMotion, singularityMode } =
    useExperience();
  const spatialActive = !classicView && !prefersReducedMotion;
  const isWhiteHole = singularityMode === "white";

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "end start"],
  });

  const y = useMotionValue(0);
  const modeValue = useMotionValue(isWhiteHole ? 1 : 0);
  useEffect(() => {
    modeValue.set(isWhiteHole ? 1 : 0);
  }, [isWhiteHole, modeValue]);

  useEffect(() => {
    if (!spatialActive) {
      y.set(0);
      return;
    }

    const syncStage = (v: number) => {
      const { edge, dir } = getZoneState(v, disableExit);

      const stageEl = stageRef.current;
      if (stageEl) {
        if (dir === 0 || edge <= 0.001) {
          y.set(0);
        } else {
          const rect = stageEl.getBoundingClientRect();
          const stageCenterY = rect.top + rect.height * 0.5;
          const viewportCenterY = window.innerHeight * 0.5;
          const deltaToHoleY = viewportCenterY - stageCenterY;
          const pull = Math.pow(edge, 0.72);
          y.set(deltaToHoleY * pull);
        }
      }

      const dispEl = displacementRef.current;
      if (dispEl) {
        const crumpleScale =
          edge > 0.001
            ? Math.round(Math.pow(edge, 0.85) * 1240) / 10
            : 0;
        dispEl.setAttribute("scale", String(crumpleScale));
      }

      const prevEdge = prevEdgeRef.current;
      prevEdgeRef.current = edge;
      const whiteActive = modeValue.get() >= 0.5;

      if (!whiteActive && prevEdge < 0.22 && edge >= 0.22) {
        playPaperCrumple("black", 0.85);
      } else if (whiteActive && prevEdge > 0.72 && edge <= 0.72) {
        playPaperCrumple("white", 0.9);
      }
    };

    const initialV = scrollYProgress.get();
    prevEdgeRef.current = getZoneState(initialV, disableExit).edge;
    syncStage(initialV);

    const unsubscribe = scrollYProgress.on("change", syncStage);
    const onResize = () => syncStage(scrollYProgress.get());
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      unsubscribe();
      window.removeEventListener("resize", onResize);
    };
  }, [scrollYProgress, spatialActive, disableExit, modeValue, y]);

  const z = useTransform(scrollYProgress, (v) => {
    const { edge, dir } = getZoneState(v, disableExit);
    if (dir === 1) return -Math.pow(edge, 1.35) * 580;
    if (dir === -1) return -Math.pow(edge, 1.3) * 420;
    return 0;
  });

  const scaleX = useTransform(scrollYProgress, (v) => {
    const { edge, dir } = getZoneState(v, disableExit);
    if (dir === 0) return 1;
    const buckle = Math.sin(edge * Math.PI) * 0.07;
    const minScale = dir === 1 ? 0.02 : 0.06;
    return Math.max(minScale, 1 - Math.pow(edge, 1.25) * (1 - minScale) - buckle);
  });

  const scaleY = useTransform(scrollYProgress, (v) => {
    const { edge, dir } = getZoneState(v, disableExit);
    if (dir === 0) return 1;
    const stretch = Math.sin(edge * Math.PI) * 0.06;
    const minScale = dir === 1 ? 0.02 : 0.06;
    return Math.max(minScale, 1 - Math.pow(edge, 1.32) * (1 - minScale) + stretch);
  });

  const rotateX = useTransform(scrollYProgress, (v) => {
    const { edge, dir } = getZoneState(v, disableExit);
    if (dir === 1) return Math.pow(edge, 1.15) * 62;
    if (dir === -1) return -Math.pow(edge, 1.15) * 48;
    return 0;
  });

  const rotateY = useTransform(scrollYProgress, (v) => {
    const { edge, dir } = getZoneState(v, disableExit);
    if (dir === 0) return 0;
    return axisSign * dir * Math.sin(edge * Math.PI * 0.88) * 48;
  });

  const rotateZ = useTransform(scrollYProgress, (v) => {
    const { edge, dir } = getZoneState(v, disableExit);
    if (dir === 1) return -axisSign * Math.pow(edge, 1.2) * 42;
    if (dir === -1) return axisSign * Math.pow(edge, 1.2) * 28;
    return 0;
  });

  const skewX = useTransform(scrollYProgress, (v) => {
    const { edge, dir } = getZoneState(v, disableExit);
    if (dir === 0) return 0;
    return axisSign * dir * Math.sin(edge * Math.PI * 0.85) * 18;
  });

  const skewY = useTransform(scrollYProgress, (v) => {
    const { edge, dir } = getZoneState(v, disableExit);
    if (dir === 0) return 0;
    return -axisSign * dir * Math.sin(edge * Math.PI * 0.9) * 12;
  });

  const opacity = useTransform(scrollYProgress, (v) => {
    const { edge, dir } = getZoneState(v, disableExit);
    if (dir === 0) return 1;
    if (edge < 0.88) return 1;
    return clamp01(1 - (edge - 0.88) / 0.12);
  });

  const creaseOpacity = useTransform(scrollYProgress, (v) => {
    const { edge, dir } = getZoneState(v, disableExit);
    if (dir === 0 || edge <= 0.001) return 0;
    return clamp01(Math.pow(edge, 0.72) * 0.94);
  });

  const clipPath = useTransform<number, string>(
    [scrollYProgress, modeValue],
    ([v, isWhite]) => {
      const { edge, dir } = getZoneState(v, disableExit);
      return buildCrumplePolygon(edge, dir, isWhite, seed);
    }
  );

  const filter = useTransform<number, string>(
    [scrollYProgress, modeValue],
    ([v, isWhite]) => {
      const { edge } = getZoneState(v, disableExit);
      if (edge <= 0.001) {
        return "none";
      }

      if (isWhite >= 0.5) {
        const brightness = (1 + 1.25 * Math.pow(edge, 1.1)).toFixed(3);
        const contrast = (1 + 0.35 * edge).toFixed(3);
        const glowBlur = (36 * edge).toFixed(1);
        const glowAlpha = (0.76 * edge).toFixed(3);
        return `url(#${filterId}) brightness(${brightness}) contrast(${contrast}) drop-shadow(0 0 ${glowBlur}px rgba(0, 206, 168, ${glowAlpha}))`;
      }

      const blurPx = (4.2 * Math.pow(edge, 1.85)).toFixed(2);
      const brightness = (1 - 0.74 * Math.pow(edge, 1.25)).toFixed(3);
      const contrast = (1 + 0.45 * edge).toFixed(3);
      const rimBlur = (30 * edge).toFixed(1);
      const rimAlpha = (0.72 * edge).toFixed(3);
      return `url(#${filterId}) blur(${blurPx}px) brightness(${brightness}) contrast(${contrast}) drop-shadow(0 0 ${rimBlur}px rgba(255, 162, 54, ${rimAlpha}))`;
    }
  );

  if (!spatialActive) {
    return <div>{children}</div>;
  }

  const facetFill = (tone: "dark" | "mid" | "light"): string => {
    if (isWhiteHole) {
      if (tone === "dark") return "rgba(4, 34, 46, 0.48)";
      if (tone === "mid") return "rgba(0, 206, 168, 0.34)";
      return "rgba(255, 255, 255, 0.58)";
    }
    if (tone === "dark") return "rgba(8, 3, 0, 0.82)";
    if (tone === "mid") return "rgba(232, 118, 22, 0.32)";
    return "rgba(255, 214, 148, 0.4)";
  };

  const ridgeStroke = isWhiteHole
    ? "rgba(224, 255, 250, 0.85)"
    : "rgba(255, 216, 152, 0.78)";

  return (
    <div ref={stageRef} style={{ perspective: "1100px" }}>
      <svg aria-hidden="true" className="pointer-events-none fixed h-0 w-0">
        <defs>
          <filter
            id={filterId}
            x="-20%"
            y="-20%"
            width="140%"
            height="140%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="turbulence"
              baseFrequency="0.021 0.027"
              numOctaves={3}
              seed={seed}
              result="paperCrease"
            />
            <feDisplacementMap
              ref={displacementRef}
              in="SourceGraphic"
              in2="paperCrease"
              scale={0}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <motion.div
        className="relative will-change-transform"
        style={{
          y,
          z,
          scaleX,
          scaleY,
          rotateX,
          rotateY,
          rotateZ,
          skewX,
          skewY,
          clipPath,
          opacity,
          filter,
          transformOrigin: "center center",
          transformStyle: "preserve-3d",
        }}
      >
        {children}

        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
          style={{
            opacity: creaseOpacity,
            mixBlendMode: isWhiteHole ? "screen" : "overlay",
          }}
        >
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="h-full w-full"
          >
            {CREASE_FACETS.map((facet, index) => (
              <polygon
                key={index}
                points={facet.points}
                fill={facetFill(facet.tone)}
              />
            ))}
            {CREASE_RIDGES.map((ridge, index) => (
              <polyline
                key={index}
                points={ridge}
                fill="none"
                stroke={ridgeStroke}
                strokeWidth="0.45"
                strokeLinejoin="bevel"
              />
            ))}
          </svg>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default SpatialStage;
