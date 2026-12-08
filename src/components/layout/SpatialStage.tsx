import { useRef, type ReactNode } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { useExperience } from "../../context/ExperienceContext";

interface SpatialStageProps {
  children: ReactNode;
}

const SpatialStage = ({ children }: SpatialStageProps) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const { classicView, prefersReducedMotion } = useExperience();
  const spatialActive = !classicView && !prefersReducedMotion;

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "end start"],
  });

  // Pulls sections inward & compresses into the Black Hole on scroll-down,
  // and naturally reverses (White Hole ejection) when scrolling back up.
  const scale = useTransform(
    scrollYProgress,
    [0, 0.2, 0.68, 1],
    [0.84, 1, 1, 0.62]
  );
  const opacity = useTransform(
    scrollYProgress,
    [0, 0.18, 0.72, 1],
    [0.3, 1, 1, 0]
  );
  const y = useTransform(
    scrollYProgress,
    [0, 0.2, 0.68, 1],
    [42, 0, 0, -96]
  );
  const rotateX = useTransform(
    scrollYProgress,
    [0, 0.2, 0.68, 1],
    [6, 0, 0, -14]
  );

  if (!spatialActive) {
    return <div>{children}</div>;
  }

  return (
    <div ref={stageRef} style={{ perspective: "1200px" }}>
      <motion.div
        style={{
          scale,
          opacity,
          y,
          rotateX,
          transformOrigin: "center 35%",
        }}
      >
        {children}
      </motion.div>
    </div>
  );
};

export default SpatialStage;
