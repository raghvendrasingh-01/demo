import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

import { styles } from "../../constants/styles";
import { ComputersCanvas } from "../canvas";
import { config } from "../../constants/config";
import { useExperienceControls } from "../../context/ExperienceContext";
import { playClickChime, playHoverTick } from "../../utils/sound";

const Hero = () => {
  const heroRef = useRef<HTMLElement>(null);
  const {
    classicView,
    prefersReducedMotion,
    isMobile,
    toggleClassicView,
    screenFocused,
    setScreenFocused,
    requestOpenTerminal,
    jumpToStage,
  } = useExperienceControls();

  const spatialPinned = !classicView && !prefersReducedMotion && !isMobile;

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const copyOpacity = useTransform(scrollYProgress, [0, 0.22], [1, 0]);
  const copyScale = useTransform(scrollYProgress, [0, 0.22], [1, 1.16]);
  const scrollHintOpacity = useTransform(scrollYProgress, [0, 0.1], [1, 0]);
  const stageOpacity = useTransform(scrollYProgress, [0.02, 0.38], [1, 0]);
  const stageScale = useTransform(scrollYProgress, [0, 0.38], [1, 1.12]);
  const stagePointerEvents = useTransform(scrollYProgress, (v) =>
    v >= 0.36 ? "none" : "auto"
  );

  return (
    <section
      id="hero"
      ref={heroRef}
      className={
        spatialPinned
          ? "relative mx-auto h-[180vh] w-full"
          : "relative mx-auto h-[100dvh] w-full overflow-hidden"
      }
    >
      <motion.div
        style={
          spatialPinned
            ? {
                opacity: stageOpacity,
                scale: stageScale,
                transformOrigin: "center center",
                pointerEvents: stagePointerEvents,
              }
            : undefined
        }
        className={
          spatialPinned
            ? "sticky top-0 h-[100dvh] w-full overflow-hidden"
            : "relative h-[100dvh] w-full overflow-hidden"
        }
      >
        <motion.div
          style={
            spatialPinned
              ? { opacity: copyOpacity, scale: copyScale }
              : undefined
          }
          className={`pointer-events-none absolute inset-0 top-[76px] z-20 mx-auto max-w-7xl ${styles.paddingX} flex flex-row items-start gap-4 transition-all duration-300 sm:top-[82px] sm:gap-5`}
        >
          <div
            className={`flex flex-row items-start gap-4 transition-all duration-300 sm:gap-5 ${
              screenFocused
                ? "pointer-events-none -translate-y-6 scale-95 opacity-0"
                : "opacity-100"
            }`}
          >
            <div className="mt-3 flex flex-col items-center justify-center">
              <div className="h-4 w-4 rounded-full bg-[#FF7A1A] shadow-[0_0_16px_#FF7A1A] sm:h-5 sm:w-5" />
              <div className="violet-gradient h-28 w-1 sm:h-48" />
            </div>

            <div className="max-w-3xl">
              <h1 className="font-display uppercase tracking-[-0.03em] text-[#F5F0E6] mt-1 text-[34px] font-black leading-[40px] xs:text-[42px] xs:leading-[48px] sm:text-[52px] sm:leading-[60px] lg:text-[62px] lg:leading-[70px]">
                Hi, I'm <span className="text-[#FF7A1A]">{config.hero.name}</span>
              </h1>
              <p className="font-sans text-[#D6CFC2] mt-2 text-[14px] font-medium leading-[22px] xs:text-[16px] sm:text-[19px] sm:leading-[27px] lg:text-[22px] lg:leading-[30px]">
                {config.hero.p[0]} <br className="hidden sm:block" />
                {config.hero.p[1]}
              </p>

              <div
                className={`mt-3.5 flex flex-wrap items-center gap-2 sm:mt-4 sm:gap-2.5 ${
                  screenFocused ? "pointer-events-none" : "pointer-events-auto"
                }`}
              >
                <button
                  type="button"
                  data-cursor-label="Arcade"
                  onMouseEnter={() => playHoverTick()}
                  onClick={() => jumpToStage("projects")}
                  className="cursor-target rounded-full bg-[#FF7A1A] text-[#09090B] font-semibold px-4 py-1.5 text-xs shadow-[0_0_24px_rgba(255,122,26,0.35)] transition hover:bg-[#ff8f3d]"
                >
                  Explore 5 Live Apps →
                </button>

                <button
                  type="button"
                  data-cursor-label={screenFocused ? "Reset" : "Terminal"}
                  onMouseEnter={() => playHoverTick()}
                  onClick={() => {
                    playClickChime();
                    if (screenFocused) {
                      setScreenFocused(false);
                    } else {
                      requestOpenTerminal();
                    }
                  }}
                  className="cursor-target hidden rounded-full border border-[#E8B86D]/25 bg-[#121110]/85 px-4 py-1.5 font-mono text-xs font-semibold text-[#F5F0E6] backdrop-blur-md transition hover:border-[#FF7A1A] sm:inline-flex"
                >
                  {screenFocused
                    ? "Release 3D Monitor"
                    : "Use 3D Monitor Terminal"}
                </button>

                <button
                  type="button"
                  data-cursor-label={classicView ? "3D Mode" : "Classic"}
                  onMouseEnter={() => playHoverTick()}
                  onClick={() => {
                    playClickChime();
                    toggleClassicView();
                  }}
                  className="cursor-target rounded-full border border-[#E8B86D]/25 bg-[#121110]/85 px-3.5 py-1.5 font-mono text-xs font-medium text-[#F5F0E6] backdrop-blur-md transition hover:border-[#FF7A1A]"
                >
                  {classicView ? "Switch to 3D Journey" : "Skip to Classic View"}
                </button>
              </div>
            </div>
          </div>
        </motion.div>

        <ComputersCanvas />

        <motion.div
          style={spatialPinned ? { opacity: scrollHintOpacity } : undefined}
          className={`pointer-events-none absolute bottom-5 z-20 hidden w-full items-center justify-center transition-opacity duration-300 sm:flex ${
            screenFocused ? "opacity-0" : "opacity-100"
          }`}
        >
          <button
            type="button"
            aria-label="Scroll to Overview"
            data-cursor-label="Scroll"
            onClick={() => jumpToStage("about")}
            className={`cursor-target rounded-3xl bg-transparent ${
              screenFocused
                ? "pointer-events-none"
                : "pointer-events-auto cursor-pointer"
            }`}
          >
            <div className="border-[#E8B86D]/35 flex h-[54px] w-[30px] items-start justify-center rounded-3xl border-[3px] p-1.5 backdrop-blur-sm hover:border-[#FF7A1A]">
              <motion.div
                animate={
                  classicView
                    ? { y: 0 }
                    : {
                        y: [0, 20, 0],
                      }
                }
                transition={{
                  duration: 1.5,
                  repeat: Infinity,
                  repeatType: "loop",
                }}
                className="bg-[#E8B86D] mb-1 h-2.5 w-2.5 rounded-full"
              />
            </div>
          </button>
        </motion.div>
      </motion.div>
    </section>
  );
};

export default Hero;
