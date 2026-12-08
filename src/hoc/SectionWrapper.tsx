import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

import { styles } from "../constants/styles";
import { useExperience } from "../context/ExperienceContext";

interface Props {
  Component: React.ElementType;
  idName: string;
}

const SectionWrapper = (
  Component: Props["Component"],
  idName: Props["idName"]
) =>
  function HOC() {
    const sectionRef = useRef<HTMLElement>(null);
    const { classicView, prefersReducedMotion } = useExperience();
    const spatialActive = !classicView && !prefersReducedMotion;

    const { scrollYProgress } = useScroll({
      target: sectionRef,
      offset: ["start end", "end start"],
    });

    const scale = useTransform(
      scrollYProgress,
      [0, 0.25, 0.75, 1],
      [0.95, 1, 1, 0.96]
    );
    const opacity = useTransform(
      scrollYProgress,
      [0, 0.16, 0.84, 1],
      [0.45, 1, 1, 0.55]
    );
    const y = useTransform(scrollYProgress, [0, 0.25, 0.85, 1], [32, 0, 0, -24]);

    return (
      <motion.section
        ref={sectionRef}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.08 }}
        className={`${styles.padding} relative z-10 mx-auto max-w-7xl`}
        id={idName}
      >
        <span className="hash-span">&nbsp;</span>

        {spatialActive ? (
          <motion.div
            style={{ scale, opacity, y }}
            className="rounded-3xl border border-white/10 bg-[#08061a]/70 p-5 shadow-[0_0_80px_rgba(145,94,255,0.12)] backdrop-blur-md sm:p-8 lg:p-10"
          >
            <Component />
          </motion.div>
        ) : (
          <Component />
        )}
      </motion.section>
    );
  };

export default SectionWrapper;
