import { useCallback, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";

import { TechConstellationCanvas } from "../canvas";
import { SectionWrapper } from "../../hoc";
import { projects, technologies } from "../../constants";
import { config } from "../../constants/config";
import { Header } from "../atoms/Header";
import { fadeIn } from "../../utils/motion";
import type { TTechCategory, TTechnology } from "../../types";
import { useExperience } from "../../context/ExperienceContext";
import { playClickChime, playHoverTick } from "../../utils/sound";

const CATEGORIES: (TTechCategory | "All")[] = [
  "All",
  "Frontend",
  "3D & Motion",
  "Backend & Data",
  "Tooling",
];

const Tech = () => {
  const navigate = useNavigate();
  const { classicView, prefersReducedMotion, jumpToStage } = useExperience();
  const [selectedTech, setSelectedTech] = useState<TTechnology>(
    technologies.find((t) => t.name === "Three JS") || technologies[0]
  );
  const [hoveredTech, setHoveredTech] = useState<TTechnology | null>(null);
  const [activeCategory, setActiveCategory] = useState<TTechCategory | "All">(
    "All"
  );

  // Ref shared directly with R3F useFrame so chip & node hover causes ZERO 3D scene re-renders
  const hoveredTechNameRef = useRef<string | null>(null);

  const handleHoverTech = useCallback((tech: TTechnology | null) => {
    hoveredTechNameRef.current = tech?.name ?? null;
    setHoveredTech(tech);
  }, []);

  const handleSelectTech = useCallback((tech: TTechnology) => {
    setSelectedTech(tech);
  }, []);

  const inspectedTech = hoveredTech || selectedTech;

  const matchingProjects = useMemo(() => {
    return projects.filter((p) => p.techStack.includes(inspectedTech.name));
  }, [inspectedTech.name]);

  const filteredChips = useMemo(() => {
    if (activeCategory === "All") return technologies;
    return technologies.filter((t) => t.category === activeCategory);
  }, [activeCategory]);

  return (
    <>
      <Header useMotion={true} {...config.sections.tech} />

      <motion.p
        variants={fadeIn("", "", 0.1, 1)}
        className="text-secondary mt-4 max-w-3xl text-[16px] leading-[28px]"
      >
        {config.sections.tech.content}
      </motion.p>

      {/* Category Filter Pills */}
      <div className="mt-6 flex flex-wrap items-center gap-2.5">
        {CATEGORIES.map((category) => {
          const active = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => {
                playClickChime();
                setActiveCategory(category);
                if (
                  category !== "All" &&
                  selectedTech.category !== category
                ) {
                  const firstInCat = technologies.find(
                    (t) => t.category === category
                  );
                  if (firstInCat) setSelectedTech(firstInCat);
                }
              }}
              onMouseEnter={() => playHoverTick()}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold tracking-wide transition-all ${
                active
                  ? "border-[#915EFF] bg-[#915EFF]/20 text-white shadow-[0_0_20px_rgba(145,94,255,0.35)]"
                  : "border-white/10 bg-tertiary/70 text-secondary hover:border-white/25 hover:text-white"
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* Single-Canvas 3D Constellation + Inspector */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="relative h-[380px] overflow-hidden rounded-2xl border border-white/10 bg-[#0b081f]/80 shadow-card sm:h-[460px] lg:col-span-7">
          <TechConstellationCanvas
            hoveredTechNameRef={hoveredTechNameRef}
            selectedTechName={selectedTech.name}
            activeCategory={activeCategory}
            reducedMotion={classicView || prefersReducedMotion}
            onHoverTech={handleHoverTech}
            onSelectTech={handleSelectTech}
          />
        </div>

        {/* Inspector Drawer */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-tertiary/80 p-6 backdrop-blur-md lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-[#f5f3ff]"
                  style={{
                    boxShadow: `0 0 24px ${inspectedTech.color}44`,
                  }}
                >
                  <img
                    src={inspectedTech.icon}
                    alt={inspectedTech.name}
                    className="h-8 w-8 object-contain"
                  />
                </div>
                <div>
                  <span
                    className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider"
                    style={{
                      backgroundColor: `${inspectedTech.color}22`,
                      color: inspectedTech.color,
                    }}
                  >
                    {inspectedTech.category}
                  </span>
                  <h3 className="mt-1 text-xl font-bold text-white">
                    {inspectedTech.name}
                  </h3>
                </div>
              </div>

              <span className="text-xs font-mono text-secondary">
                {technologies.findIndex((t) => t.name === inspectedTech.name) + 1}
                /{technologies.length}
              </span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-secondary">
              {inspectedTech.summary}
            </p>

            {/* Matching Live Projects */}
            <div className="mt-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-white/80">
                  Used in Live Apps ({matchingProjects.length})
                </span>
                {matchingProjects.length > 0 && (
                  <button
                    type="button"
                    onClick={() => jumpToStage("projects")}
                    className="text-xs font-medium text-[#915EFF] hover:underline"
                  >
                    View in Arcade →
                  </button>
                )}
              </div>

              {matchingProjects.length > 0 ? (
                <div className="mt-3 space-y-2.5">
                  {matchingProjects.map((project) => (
                    <div
                      key={project.id}
                      onMouseEnter={() => playHoverTick()}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0d0a24]/85 px-3.5 py-2.5 transition-colors hover:border-white/25"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: project.accentColor }}
                          />
                          <p className="truncate text-sm font-semibold text-white">
                            {project.name}
                          </p>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-secondary">
                          {project.category} • {project.badge}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playClickChime();
                          navigate(project.sourceCodeLink);
                        }}
                        className="shrink-0 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-[#915EFF] hover:border-[#915EFF]"
                      >
                        Launch
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-3 rounded-xl border border-dashed border-white/15 bg-[#0d0a24]/50 p-4 text-xs leading-relaxed text-secondary">
                  Core full-stack & state architecture technology across prototype
                  services. Select{" "}
                  <button
                    type="button"
                    onClick={() => {
                      const three = technologies.find(
                        (t) => t.name === "Three JS"
                      );
                      if (three) setSelectedTech(three);
                    }}
                    className="font-semibold text-[#915EFF] underline"
                  >
                    Three JS
                  </button>{" "}
                  or{" "}
                  <button
                    type="button"
                    onClick={() => {
                      const react = technologies.find(
                        (t) => t.name === "React JS"
                      );
                      if (react) setSelectedTech(react);
                    }}
                    className="font-semibold text-[#00cea8] underline"
                  >
                    React JS
                  </button>{" "}
                  to jump directly into live apps.
                </div>
              )}
            </div>
          </div>

          {/* Quick-Select Accessible Chip Strip */}
          <div className="mt-6 border-t border-white/10 pt-4">
            <p className="mb-2 text-[11px] uppercase tracking-wider text-secondary">
              Quick Select Node
            </p>
            <div className="flex flex-wrap gap-1.5">
              {filteredChips.map((tech) => {
                const selected = inspectedTech.name === tech.name;
                return (
                  <button
                    key={tech.name}
                    type="button"
                    onClick={() => {
                      playClickChime();
                      setSelectedTech(tech);
                    }}
                    onMouseEnter={() => {
                      playHoverTick();
                      handleHoverTech(tech);
                    }}
                    onMouseLeave={() => handleHoverTech(null)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all ${
                      selected
                        ? "border-white/40 bg-white/15 text-white"
                        : "border-white/5 bg-white/[0.03] text-secondary hover:border-white/20 hover:text-white"
                    }`}
                  >
                    {tech.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default SectionWrapper(Tech, "tech");
