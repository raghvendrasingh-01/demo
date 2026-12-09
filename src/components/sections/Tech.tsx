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
import { useExperienceControls } from "../../context/ExperienceContext";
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
  const { classicView, prefersReducedMotion, jumpToStage } =
    useExperienceControls();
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
        className="mt-4 max-w-3xl text-[16px] leading-[28px] text-[#B8B0A4]"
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
              className={`cursor-target rounded-full border px-4 py-1.5 font-mono text-xs font-semibold tracking-wide transition-all ${
                active
                  ? "border-[#FF7A1A] bg-[#FF7A1A]/15 text-[#F5F0E6] shadow-[0_0_20px_rgba(255,122,26,0.3)]"
                  : "border-[#E8B86D]/20 bg-[#121110]/90 text-[#B8B0A4] hover:border-[#FF7A1A]/60 hover:text-[#F5F0E6]"
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* Single-Canvas 3D Constellation + Inspector */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="relative h-[380px] overflow-hidden rounded-xl border border-[#E8B86D]/20 bg-[#121110]/90 shadow-card transition-colors hover:border-[#FF7A1A]/60 sm:h-[460px] lg:col-span-7">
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
        <div className="flex flex-col justify-between rounded-xl border border-[#E8B86D]/20 bg-[#121110]/95 p-6 transition-colors hover:border-[#FF7A1A]/60 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E8B86D]/25 bg-[#F5F0E6]"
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
                  <span className="inline-block rounded-full border border-[#E8B86D]/20 bg-[#1A1816] px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E8B86D]">
                    {inspectedTech.category}
                  </span>
                  <h3 className="font-display mt-1 text-xl font-bold text-[#F5F0E6]">
                    {inspectedTech.name}
                  </h3>
                </div>
              </div>

              <span className="font-mono text-xs text-[#A8A29E]">
                {technologies.findIndex((t) => t.name === inspectedTech.name) + 1}
                /{technologies.length}
              </span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#B8B0A4]">
              {inspectedTech.summary}
            </p>

            {/* Matching Live Projects */}
            <div className="mt-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#E8B86D]">
                  Used in Live Apps ({matchingProjects.length})
                </span>
                {matchingProjects.length > 0 && (
                  <button
                    type="button"
                    data-cursor-label="Arcade"
                    onClick={() => jumpToStage("projects")}
                    className="cursor-target font-mono text-xs font-medium text-[#FF7A1A] hover:underline"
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
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#E8B86D]/20 bg-[#0E0D0C]/90 px-3.5 py-2.5 transition-colors hover:border-[#FF7A1A]/60"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: project.accentColor }}
                          />
                          <p className="font-display truncate text-sm font-semibold text-[#F5F0E6]">
                            {project.name}
                          </p>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-[#B8B0A4]">
                          {project.category} • {project.badge}
                        </p>
                      </div>
                      <button
                        type="button"
                        data-cursor-label="Open"
                        onClick={() => {
                          playClickChime();
                          navigate(project.sourceCodeLink);
                        }}
                        className="cursor-target shrink-0 rounded-lg border border-[#E8B86D]/20 bg-[#1A1816] px-2.5 py-1 font-mono text-xs font-semibold text-[#E8B86D] transition hover:border-[#FF7A1A] hover:bg-[#FF7A1A] hover:text-[#09090B]"
                      >
                        Launch
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-3 rounded-xl border border-dashed border-[#E8B86D]/25 bg-[#0E0D0C]/70 p-4 text-xs leading-relaxed text-[#B8B0A4]">
                  Core full-stack &amp; state architecture technology across prototype
                  services. Select{" "}
                  <button
                    type="button"
                    onClick={() => {
                      const three = technologies.find(
                        (t) => t.name === "Three JS"
                      );
                      if (three) setSelectedTech(three);
                    }}
                    className="cursor-target font-mono font-semibold text-[#FF7A1A] underline"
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
                    className="cursor-target font-mono font-semibold text-[#E8B86D] underline"
                  >
                    React JS
                  </button>{" "}
                  to jump directly into live apps.
                </div>
              )}
            </div>
          </div>

          {/* Quick-Select Accessible Chip Strip */}
          <div className="mt-6 border-t border-[#E8B86D]/20 pt-4">
            <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-[#E8B86D]">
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
                    }}
                    className={`cursor-target rounded-lg border px-2.5 py-1 font-mono text-[11px] font-medium transition-all ${
                      selected
                        ? "border-[#FF7A1A] bg-[#FF7A1A]/20 text-[#F5F0E6]"
                        : "border-[#E8B86D]/20 bg-[#1A1816] text-[#E8B86D] hover:border-[#FF7A1A]/60 hover:text-[#F5F0E6]"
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
