import { motion } from "framer-motion";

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
    const { classicView, prefersReducedMotion } = useExperience();
    const spatialActive = !classicView && !prefersReducedMotion;

    return (
      <motion.section
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.08 }}
        className={`${styles.padding} relative z-10 mx-auto max-w-7xl`}
        id={idName}
      >
        <span className="hash-span">&nbsp;</span>

        {spatialActive ? (
          <div className="rounded-3xl border border-white/10 bg-[#08061a]/70 p-5 shadow-[0_0_80px_rgba(145,94,255,0.12)] backdrop-blur-md sm:p-8 lg:p-10">
            <Component />
          </div>
        ) : (
          <Component />
        )}
      </motion.section>
    );
  };

export default SectionWrapper;
