import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

import { services } from "../../constants";
import { SectionWrapper } from "../../hoc";
import { fadeIn } from "../../utils/motion";
import { config } from "../../constants/config";
import { Header } from "../atoms/Header";
import { RollingCounter } from "../atoms/RollingCounter";
import { playClickChime, playHoverTick } from "../../utils/sound";

interface IServiceCard {
  index: number;
  title: string;
  icon: string;
  summary: string;
  stack: string[];
}

const ServiceCard: React.FC<IServiceCard> = ({
  index,
  title,
  icon,
  summary,
  stack,
}) => {
  const cardRef = useRef<HTMLButtonElement>(null);
  const [flipped, setFlipped] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [canAnimate, setCanAnimate] = useState(false);
  const [fineHover, setFineHover] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setFineHover(fine.matches);
      setCanAnimate(fine.matches && !reduce.matches);
    };
    update();
    fine.addEventListener("change", update);
    reduce.addEventListener("change", update);
    return () => {
      fine.removeEventListener("change", update);
      reduce.removeEventListener("change", update);
    };
  }, []);

  const code = `0${index + 1}`;

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!canAnimate || e.pointerType !== "mouse" || !cardRef.current) return;
    const el = cardRef.current;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty("--mouse-x", `${x.toFixed(1)}px`);
    el.style.setProperty("--mouse-y", `${y.toFixed(1)}px`);
    const nx = (x / Math.max(1, rect.width) - 0.5) * 2;
    const ny = (y / Math.max(1, rect.height) - 0.5) * 2;
    const rx = (-ny * 4.5).toFixed(2);
    const ry = (nx * 4.5).toFixed(2);
    el.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLButtonElement>) => {
    playHoverTick();
    if (fineHover && e.pointerType === "mouse") {
      setHovered(true);
      setFlipped(true);
    }
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (fineHover && e.pointerType === "mouse") {
      setHovered(false);
      setFlipped(false);
      if (cardRef.current) {
        cardRef.current.style.transform = "rotateX(0deg) rotateY(0deg)";
      }
    }
  };

  const handleClick = () => {
    playClickChime();
    setFlipped((prev) => !prev);
  };

  const spotlightBg =
    "radial-gradient(360px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(255, 122, 26, 0.16), transparent 65%)";
  const borderBg =
    "radial-gradient(300px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(255, 122, 26, 0.72), transparent 65%)";

  return (
    <motion.div
      variants={fadeIn("right", "tween", index * 0.06, 0.35)}
      className="h-full"
      style={{ perspective: "1100px" }}
    >
      <button
        ref={cardRef}
        type="button"
        aria-pressed={flipped}
        aria-label={`${title} — inspect capability details`}
        data-cursor-label="Inspect"
        onPointerMove={handlePointerMove}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        className="cursor-target group relative block h-full min-h-[280px] w-full rounded-2xl text-left outline-none focus-visible:ring-2 focus-visible:ring-[#FF7A1A]"
        style={{
          transformStyle: "preserve-3d",
          transition:
            hovered && canAnimate
              ? "transform 160ms ease-out"
              : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div
          className="relative h-full min-h-[280px] w-full rounded-2xl transition-transform duration-500"
          style={{
            transformStyle: "preserve-3d",
            transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
            transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <div
            data-snapshot-hidden={flipped ? "true" : undefined}
            className="absolute inset-0 isolate flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl border border-[#E8B86D]/20 bg-[#121110]/95 p-6 transition-colors duration-300 group-hover:border-[#FF7A1A]/65"
            style={{
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10 transition-opacity duration-300"
              style={{
                borderRadius: "inherit",
                opacity: hovered && canAnimate ? 1 : 0,
                background: spotlightBg,
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-px z-10 transition-opacity duration-300"
              style={{
                borderRadius: "inherit",
                opacity: hovered && canAnimate ? 1 : 0,
                padding: "1px",
                background: borderBg,
                WebkitMask:
                  "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
                WebkitMaskComposite: "xor",
                maskComposite: "exclude",
              }}
            />

            <div className="flex items-start justify-between">
              <span className="font-mono text-xs font-semibold tracking-widest text-[#E8B86D]">
                {code}
              </span>
              <span className="h-3 w-3 rounded-tr-md border-r border-t border-[#FF7A1A]/50 transition-colors group-hover:border-[#FF7A1A]" />
            </div>

            <div className="flex flex-col items-center py-3 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-[#E8B86D]/20 bg-[#0E0D0C] p-3 transition-colors group-hover:border-[#FF7A1A]/50">
                <img
                  src={icon}
                  alt={title}
                  className="h-full w-full object-contain"
                />
              </div>
              <h3 className="font-display mt-5 text-[20px] font-bold leading-snug text-[#F5F0E6]">
                {title}
              </h3>
            </div>

            <div className="flex items-center justify-between border-t border-[#E8B86D]/15 pt-3 font-mono text-[10px] uppercase tracking-wider text-[#B8B0A4]">
              <span>HOVER / TAP TO INSPECT →</span>
            </div>
          </div>

          <div
            data-snapshot-hidden={!flipped ? "true" : undefined}
            className="absolute inset-0 isolate flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl border border-[#FF7A1A]/65 bg-[#121110]/95 p-6"
            style={{
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
              boxShadow: "0 20px 50px -20px rgba(0, 0, 0, 0.85)",
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10 transition-opacity duration-300"
              style={{
                borderRadius: "inherit",
                opacity: hovered && canAnimate ? 1 : 0.7,
                background: spotlightBg,
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-px z-10 transition-opacity duration-300"
              style={{
                borderRadius: "inherit",
                opacity: hovered && canAnimate ? 1 : 0,
                padding: "1px",
                background: borderBg,
                WebkitMask:
                  "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
                WebkitMaskComposite: "xor",
                maskComposite: "exclude",
              }}
            />

            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold tracking-widest text-[#E8B86D]">
                  {code}
                </span>
                <span className="h-3 w-3 rounded-tr-md border-r border-t border-[#E8B86D]/50" />
              </div>

              <h3 className="font-display mt-3 text-[19px] font-bold leading-snug text-[#FF7A1A]">
                {title}
              </h3>

              <p className="mt-2.5 text-[13px] leading-relaxed text-[#B8B0A4]">
                {summary}
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5 border-t border-[#E8B86D]/15 pt-3">
              {stack.map((item) => (
                <span
                  key={item}
                  className="rounded-md border border-[#E8B86D]/25 bg-[#0E0D0C] px-2 py-0.5 font-mono text-[10px] font-medium text-[#F5F0E6]"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </button>
    </motion.div>
  );
};

const About = () => {
  return (
    <>
      <Header useMotion={true} {...config.sections.about} />

      <motion.p
        variants={fadeIn("", "", 0.04, 0.32)}
        className="mt-4 max-w-3xl text-[17px] leading-[30px] text-[#B8B0A4]"
      >
        {config.sections.about.content}
      </motion.p>

      <motion.div
        variants={fadeIn("", "", 0.08, 0.35)}
        className="mt-6 flex gap-6"
      >
        <a
          href="https://github.com/raghvendrasingh-01"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="GitHub profile"
          data-cursor-label="GitHub"
          className="cursor-target flex h-12 w-12 items-center justify-center rounded-xl border border-[#E8B86D]/20 bg-[#121110]/90 text-[#F5F0E6] transition-colors hover:border-[#FF7A1A]/60 hover:bg-[#FF7A1A]/15"
        >
          <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
          </svg>
        </a>
        <a
          href="https://www.linkedin.com/in/raghvendra-singh-480ab536b/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="LinkedIn profile"
          data-cursor-label="LinkedIn"
          className="cursor-target flex h-12 w-12 items-center justify-center rounded-xl border border-[#E8B86D]/20 bg-[#121110]/90 text-[#F5F0E6] transition-colors hover:border-[#FF7A1A]/60 hover:bg-[#FF7A1A]/15"
        >
          <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
          </svg>
        </a>
        <a
          href="https://www.instagram.com/raghvendrasingh_01/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Instagram profile"
          data-cursor-label="Instagram"
          className="cursor-target flex h-12 w-12 items-center justify-center rounded-xl border border-[#E8B86D]/20 bg-[#121110]/90 text-[#F5F0E6] transition-colors hover:border-[#FF7A1A]/60 hover:bg-[#FF7A1A]/15"
        >
          <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
          </svg>
        </a>
      </motion.div>

      <div className="mt-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E8B86D]/20 bg-[#121110]/90 px-4 py-3.5">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#E8B86D]">
            INSTITUTION
          </div>
          <div className="font-display mt-1 text-base font-bold text-[#F5F0E6]">
            IIIT Bhubaneswar
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-[#B8B0A4]">
            B.Tech • Engineering
          </div>
        </div>

        <div className="rounded-xl border border-[#E8B86D]/20 bg-[#121110]/90 px-4 py-3.5">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#E8B86D]">
            SHIPPED WORK
          </div>
          <div className="font-display mt-1 text-base font-bold text-[#F5F0E6]">
            05 Live Apps
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-[#B8B0A4]">
            Interactive Full-Stack
          </div>
        </div>

        <div className="rounded-xl border border-[#E8B86D]/20 bg-[#121110]/90 px-4 py-3.5">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#E8B86D]">
            CORE FOCUS
          </div>
          <div className="font-display mt-1 text-base font-bold text-[#F5F0E6]">
            WebGL + AI
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-[#B8B0A4]">
            3D Systems &amp; Agents
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[#E8B86D]/20 bg-[#121110]/90 px-4 py-3.5">
          <div>
            <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#E8B86D]">
              AVAILABILITY
            </div>
            <div className="font-display mt-1 flex items-center gap-2 text-base font-bold text-[#F5F0E6]">
              <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00CEA8] opacity-60" />
                <span className="relative h-2 w-2 rounded-full bg-[#00CEA8]" />
              </span>
              <span>Open to Roles</span>
            </div>
          </div>
          <a
            href={config.html.resumeUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-cursor-label="Resume"
            onMouseEnter={() => playHoverTick()}
            onClick={() => playClickChime()}
            className="cursor-target mt-1 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#FF7A1A] transition hover:text-[#E8B86D]"
          >
            <span>Resume PDF →</span>
          </a>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="flex items-start justify-between gap-4 border border-[#E8B86D]/15 bg-[#121110] px-4 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 shrink-0 bg-[#FF7A1A]" />
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#FF7A1A]">
                EDUCATION // 2025 – PRESENT
              </span>
            </div>
            <div className="font-display mt-1.5 text-base font-bold text-[#F5F0E6]">
              B.Tech. in Computer Science &amp; Engineering
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-[#B8B0A4]">
              IIIT Bhubaneswar
            </div>
          </div>
          <span className="shrink-0 border border-[#E8B86D]/25 bg-[#0E0D0C] px-2.5 py-1 font-mono text-[11px] font-bold text-[#E8B86D]">
            CGPA: <RollingCounter value={9.42} decimals={2} />
          </span>
        </div>

        <div className="flex items-start justify-between gap-4 border border-[#E8B86D]/15 bg-[#121110] px-4 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 shrink-0 bg-[#FF7A1A]" />
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#FF7A1A]">
                MILESTONE // 2024
              </span>
            </div>
            <div className="font-display mt-1.5 text-base font-bold text-[#F5F0E6]">
              Class XII (CISCE)
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-[#B8B0A4]">
              St. Thomas Senior Secondary School
            </div>
          </div>
          <span className="shrink-0 border border-[#E8B86D]/25 bg-[#0E0D0C] px-2.5 py-1 font-mono text-[11px] font-bold text-[#E8B86D]">
            <RollingCounter value={96.25} decimals={2} suffix="%" />
          </span>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {services.map((service, index) => (
          <ServiceCard key={service.title} index={index} {...service} />
        ))}
      </div>
    </>
  );
};

export default SectionWrapper(About, "about");
