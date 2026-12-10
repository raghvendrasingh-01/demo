import { useCallback, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { TechConstellationCanvas } from "../canvas";
import { SectionWrapper } from "../../hoc";
import { projects, technologies } from "../../constants";
import { config } from "../../constants/config";
import { Header } from "../atoms/Header";
import { SpotlightCard } from "../atoms/SpotlightCard";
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

type InspectorTab = "overview" | "apps" | "nodes";

const CATEGORY_ROLES: Record<TTechCategory, string> = {
  Frontend:
    "Component UI engineering, strict type contracts, and high-frequency browser interactions.",
  "3D & Motion":
    "Real-time WebGL viewports, shader choreography, and spring-driven spatial polish.",
  "Backend & Data":
    "Stateless API orchestration, schema persistence, and scalable inference routing.",
  Tooling:
    "Branch discipline, containerized environments, and reproducible delivery workflows.",
};

const Tech = () => {
  const { classicView, prefersReducedMotion, jumpToStage } =
    useExperienceControls();
  const [selectedTech, setSelectedTech] = useState<TTechnology>(
    technologies.find((t) => t.name === "Three JS") || technologies[0]
  );
  const [hoveredTech, setHoveredTech] = useState<TTechnology | null>(null);
  const [activeCategory, setActiveCategory] = useState<TTechCategory | "All">(
    "All"
  );
  const [activeTab, setActiveTab] = useState<InspectorTab>("overview");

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

  const selectedIndex =
    technologies.findIndex((t) => t.name === inspectedTech.name) + 1;

  const tabs: { id: InspectorTab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "apps", label: `Live Apps (${matchingProjects.length})` },
    { id: "nodes", label: "All Nodes" },
  ];

  const disableMotionEffects = classicView || prefersReducedMotion;

  return (
    <>
      <Header useMotion={true} {...config.sections.tech} />

      <motion.p
        variants={fadeIn("", "", 0.1, 1)}
        className="mt-4 max-w-3xl text-[16px] leading-[28px] text-[#B8B0A4]"
      >
        {config.sections.tech.content}
      </motion.p>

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

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="relative h-[380px] overflow-hidden rounded-2xl border border-[#E8B86D]/20 bg-[#121110]/90 shadow-card transition-colors hover:border-[#FF7A1A]/65 sm:h-[460px] lg:col-span-7">
          <TechConstellationCanvas
            hoveredTechNameRef={hoveredTechNameRef}
            selectedTechName={selectedTech.name}
            activeCategory={activeCategory}
            reducedMotion={disableMotionEffects}
            onHoverTech={handleHoverTech}
            onSelectTech={handleSelectTech}
          />
        </div>

        <SpotlightCard
          disabled={disableMotionEffects}
          className="flex min-h-[460px] flex-col p-6 lg:col-span-5"
        >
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
                <span className="inline-block rounded-full border border-[#E8B86D]/20 bg-[#0E0D0C] px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E8B86D]">
                  {inspectedTech.category}
                </span>
                <h3 className="font-display mt-1 text-xl font-bold text-[#F5F0E6]">
                  {inspectedTech.name}
                </h3>
              </div>
            </div>

            <span className="font-mono text-xs text-[#E8B86D]">
              {selectedIndex}/{technologies.length}
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Technology inspector sections"
            className="mt-5 grid grid-cols-3 gap-1.5 rounded-xl border border-[#E8B86D]/20 bg-[#0E0D0C] p-1"
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-cursor-label="Tab"
                  onMouseEnter={() => playHoverTick()}
                  onClick={() => {
                    playClickChime();
                    setActiveTab(tab.id);
                  }}
                  className={`cursor-target relative rounded-lg px-2 py-2 font-mono text-[11px] font-semibold transition-colors ${
                    selected
                      ? "text-[#F5F0E6]"
                      : "text-[#B8B0A4] hover:text-[#E8B86D]"
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="tech-inspector-tab"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-lg border-b-2 border-[#FF7A1A] bg-[#FF7A1A]/15"
                    />
                  )}
                  <span className="relative z-10 whitespace-nowrap">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex min-h-[260px] flex-1 flex-col">
            <AnimatePresence mode="wait">
              {activeTab === "overview" && (
                <motion.div
                  key="overview"
                  role="tabpanel"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.12, ease: "easeOut" }}
                  className="flex flex-1 flex-col justify-between gap-4"
                >
                  <div className="space-y-4">
                    <p className="text-sm leading-relaxed text-[#B8B0A4]">
                      {inspectedTech.summary}
                    </p>

                    <div className="rounded-xl border border-[#E8B86D]/20 bg-[#0E0D0C] p-4">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#E8B86D]">
                          Core Role
                        </span>
                        <span className="font-mono text-[10px] text-[#FF7A1A]">
                          {matchingProjects.length > 0
                            ? `${matchingProjects.length} Active Apps`
                            : "Foundation Layer"}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[#F5F0E6]/90">
                        {CATEGORY_ROLES[inspectedTech.category]}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 border-t border-[#E8B86D]/15 pt-4">
                    <button
                      type="button"
                      data-cursor-label="Apps"
                      onMouseEnter={() => playHoverTick()}
                      onClick={() => {
                        playClickChime();
                        setActiveTab("apps");
                      }}
                      className="cursor-target flex-1 rounded-xl bg-[#FF7A1A] px-3.5 py-2 font-mono text-xs font-semibold text-[#09090B] transition hover:bg-[#ff8f3d]"
                    >
                      Live Apps ({matchingProjects.length}) →
                    </button>
                    <button
                      type="button"
                      data-cursor-label="Nodes"
                      onMouseEnter={() => playHoverTick()}
                      onClick={() => {
                        playClickChime();
                        setActiveTab("nodes");
                      }}
                      className="cursor-target rounded-xl border border-[#E8B86D]/25 bg-[#0E0D0C] px-3 py-2 font-mono text-xs font-semibold text-[#E8B86D] transition hover:border-[#FF7A1A] hover:text-[#F5F0E6]"
                    >
                      All Nodes
                    </button>
                    <button
                      type="button"
                      data-cursor-label="Arcade"
                      onClick={() => {
                        playClickChime();
                        jumpToStage("projects");
                      }}
                      className="cursor-target rounded-xl border border-[#E8B86D]/20 bg-[#0E0D0C] px-3 py-2 font-mono text-xs font-medium text-[#B8B0A4] transition hover:border-[#FF7A1A] hover:text-[#FF7A1A]"
                    >
                      Arcade →
                    </button>
                  </div>
                </motion.div>
              )}

              {activeTab === "apps" && (
                <motion.div
                  key="apps"
                  role="tabpanel"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.12, ease: "easeOut" }}
                  className="flex flex-1 flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#E8B86D]">
                        Used in Live Apps ({matchingProjects.length})
                      </span>
                      {matchingProjects.length > 0 && (
                        <button
                          type="button"
                          data-cursor-label="Arcade"
                          onClick={() => {
                            playClickChime();
                            jumpToStage("projects");
                          }}
                          className="cursor-target font-mono text-xs font-medium text-[#FF7A1A] hover:underline"
                        >
                          View in Arcade →
                        </button>
                      )}
                    </div>

                    {matchingProjects.length > 0 ? (
                      <div className="mt-3 max-h-[235px] space-y-2.5 overflow-y-auto pr-1">
                        {matchingProjects.map((project) => (
                          <div
                            key={project.id}
                            onMouseEnter={() => playHoverTick()}
                            className="flex items-center justify-between gap-3 rounded-xl border border-[#E8B86D]/20 bg-[#0E0D0C] px-3.5 py-2.5 transition-colors hover:border-[#FF7A1A]/65"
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
                            <a
                              href={project.liveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-cursor-label="Open"
                              onClick={(e) => {
                                e.preventDefault();
                                playClickChime();
                                if (/^https?:\/\//i.test(project.liveUrl)) {
                                  window.open(
                                    project.liveUrl,
                                    "_blank",
                                    "noopener,noreferrer"
                                  );
                                }
                              }}
                              className="cursor-target shrink-0 rounded-lg border border-[#E8B86D]/20 bg-[#1A1816] px-2.5 py-1 font-mono text-xs font-semibold text-[#E8B86D] transition hover:border-[#FF7A1A] hover:bg-[#FF7A1A] hover:text-[#09090B]"
                            >
                              Launch
                            </a>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-3 rounded-xl border border-dashed border-[#E8B86D]/25 bg-[#0E0D0C] p-4 text-xs leading-relaxed text-[#B8B0A4]">
                        Core full-stack &amp; state architecture technology across
                        prototype services. Select{" "}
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
                </motion.div>
              )}

              {activeTab === "nodes" && (
                <motion.div
                  key="nodes"
                  role="tabpanel"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.12, ease: "easeOut" }}
                  className="flex flex-1 flex-col justify-between gap-4"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[#E8B86D]">
                        Quick Select Node
                      </span>
                      <span className="font-mono text-[11px] text-[#B8B0A4]">
                        {filteredChips.length} nodes
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {filteredChips.map((tech) => {
                        const selected = inspectedTech.name === tech.name;
                        return (
                          <button
                            key={tech.name}
                            type="button"
                            data-cursor-label="Select"
                            onClick={() => {
                              playClickChime();
                              setSelectedTech(tech);
                            }}
                            onMouseEnter={() => {
                              playHoverTick();
                            }}
                            className={`cursor-target group relative isolate overflow-hidden rounded-lg border px-3 py-1.5 font-mono text-[11px] font-medium transition-colors duration-200 ${
                              selected
                                ? "border-[#FF7A1A] bg-[#FF7A1A]/20 text-[#F5F0E6]"
                                : "border-[#E8B86D]/20 bg-[#0E0D0C] text-[#E8B86D] hover:border-[#FF7A1A] hover:text-[#F5F0E6]"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                              style={{
                                backgroundImage:
                                  "radial-gradient(rgba(255, 122, 26, 0.36) 1px, transparent 1px)",
                                backgroundSize: "6px 6px",
                              }}
                            />
                            <span className="relative z-10 flex items-center gap-1.5">
                              <span
                                className="h-1.5 w-1.5 shrink-0 rounded-full"
                                style={{ backgroundColor: tech.color }}
                              />
                              <span>{tech.name}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </SpotlightCard>
      </div>
    </>
  );
};

export default SectionWrapper(Tech, "tech");
