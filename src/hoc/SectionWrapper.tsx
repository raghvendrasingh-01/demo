import { useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

import { styles } from "../constants/styles";
import { useExperienceControls } from "../context/ExperienceContext";
import {
  getCreasedPaperTextures,
  type CreasedPaperTextures,
} from "../utils/creasedPaperOverlay";

interface Props {
  Component: React.ElementType;
  idName: string;
}

const SectionWrapper = (
  Component: Props["Component"],
  idName: Props["idName"]
) =>
  function HOC() {
    const cardRef = useRef<HTMLDivElement>(null);
    const { classicView, prefersReducedMotion } = useExperienceControls();
    const spatialActive = !classicView && !prefersReducedMotion;
    const [paperMarks, setPaperMarks] = useState<CreasedPaperTextures | null>(
      null
    );

    useLayoutEffect(() => {
      if (!spatialActive || !cardRef.current) {
        setPaperMarks(null);
        return;
      }
      const el = cardRef.current;
      const update = () => {
        const w = el.offsetWidth || 1152;
        const h = el.offsetHeight || 860;
        const next = getCreasedPaperTextures(idName, w, h);
        if (next) {
          setPaperMarks((prev) =>
            prev && prev.baseUrl === next.baseUrl ? prev : next
          );
        }
      };
      update();
      const ro =
        typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
      ro?.observe(el);
      return () => ro?.disconnect();
    }, [spatialActive]);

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
          <div
            ref={cardRef}
            data-spatial-card="true"
            className="spatial-paper-sheet relative rounded-3xl p-5 sm:p-8 lg:p-10 [overflow:clip]"
          >
            {paperMarks && (
              <img
                aria-hidden="true"
                src={paperMarks.baseUrl}
                alt=""
                className="pointer-events-none absolute inset-0 z-0 h-full w-full select-none object-cover opacity-95"
              />
            )}
            <div className="relative z-10">
              <Component />
            </div>
            {paperMarks && (
              <img
                aria-hidden="true"
                src={paperMarks.highlightUrl}
                alt=""
                className="pointer-events-none absolute inset-0 z-20 h-full w-full select-none object-cover opacity-65"
              />
            )}
          </div>
        ) : (
          <Component />
        )}
      </motion.section>
    );
  };

export default SectionWrapper;
