import { motion } from "framer-motion";

import { styles } from "../constants/styles";
import { useExperienceControls } from "../context/ExperienceContext";

interface Props {
  Component: React.ElementType;
  idName: string;
}

const SectionWrapper = (
  Component: Props["Component"],
  idName: Props["idName"]
) =>
  function HOC() {
    const { classicView, prefersReducedMotion } = useExperienceControls();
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
          <div className="rounded-3xl border border-white/10 bg-[#09080c]/82 p-5 shadow-[0_0_80px_rgba(145,94,255,0.12)] sm:p-8 lg:p-10">
            <Component />
          </div>
        ) : (
          <Component />
        )}
      </motion.section>
    );
  };

export default SectionWrapper;
