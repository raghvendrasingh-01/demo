import { useEffect, useMemo, useState } from "react";
import Tilt from "react-parallax-tilt";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate } from "react-router-dom";

import { SectionWrapper } from "../../hoc";
import { projects } from "../../constants";
import { fadeIn } from "../../utils/motion";
import { config } from "../../constants/config";
import { Header } from "../atoms/Header";
import type { TProject, TProjectCategory } from "../../types";
import { useExperience } from "../../context/ExperienceContext";
import { playClickChime, playHoverTick } from "../../utils/sound";

const CATEGORIES: (TProjectCategory | "All")[] = [
  "All",
  "AI / ML",
  "Interactive 3D",
  "Productivity",
];

const ProjectPreview = ({ project }: { project: TProject }) => {
  switch (project.previewId) {
    case "pulse":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#170f3a] via-[#0e0a26] to-[#081529] p-4">
          <div className="flex items-center justify-between">
            <span className="rounded bg-[#915EFF]/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#c4b5fd]">
              DEADLINE RADAR
            </span>
            <span className="font-mono text-[10px] text-[#00cea8]">
              AI ENGINE ACTIVE
            </span>
          </div>
          <div className="space-y-2">
            {[
              { label: "System Design Draft", risk: "CRITICAL", pct: "88%", color: "#f43f5e" },
              { label: "FastAPI /ai/schedule", risk: "ON TRACK", pct: "64%", color: "#915EFF" },
              { label: "Interview Prep Block", risk: "LOCKED IN", pct: "95%", color: "#00cea8" },
            ].map((row) => (
              <div
                key={row.label}
                className="rounded-lg border border-white/10 bg-black/35 px-2.5 py-1.5"
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className="truncate font-medium text-white">{row.label}</span>
                  <span className="font-mono font-semibold" style={{ color: row.color }}>
                    {row.risk}
                  </span>
                </div>
                <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full"
                    style={{ width: row.pct, backgroundColor: row.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case "resume":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#062426] via-[#091224] to-[#120b2e] p-4">
          <div className="flex items-center justify-between">
            <span className="rounded bg-[#00cea8]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#00cea8]">
              SEMANTIC MATCH
            </span>
            <span className="font-mono text-[10px] text-white/70">
              all-MiniLM-L6-v2
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-[#00cea8]/30 bg-black/40">
              <div className="text-center">
                <div className="text-xl font-black text-white">87%</div>
                <div className="text-[9px] uppercase text-[#00cea8]">Score</div>
              </div>
            </div>
            <div className="flex flex-1 flex-wrap gap-1.5">
              {["FastAPI ✓", "React ✓", "NLP ✓", "TypeScript ✓", "+ Docker"].map(
                (chip) => (
                  <span
                    key={chip}
                    className={`rounded-md border px-2 py-0.5 font-mono text-[10px] ${
                      chip.startsWith("+")
                        ? "border-amber-400/40 bg-amber-400/10 text-amber-300"
                        : "border-[#00cea8]/35 bg-[#00cea8]/10 text-[#6ee7b7]"
                    }`}
                  >
                    {chip}
                  </span>
                )
              )}
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-white/10 bg-black/35 px-3 py-1.5 font-mono text-[10px] text-secondary">
            <span>RAG Career Coach</span>
            <span className="text-[#00cea8]">READY</span>
          </div>
        </div>
      );

    case "typing":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#081d38] via-[#0d0d2b] to-[#1d103b] p-4">
          <div className="flex items-center justify-between font-mono text-[10px]">
            <span className="text-[#38bdf8]">3D KEYBOARD MATRIX</span>
            <span className="rounded bg-[#38bdf8]/20 px-2 py-0.5 text-[#7dd3fc]">
              94 WPM • 98.6%
            </span>
          </div>
          <div className="space-y-1.5">
            {[
              ["Q", "W", "E", "R", "T", "Y", "U"],
              ["A", "S", "D", "F", "G", "H", "J"],
            ].map((row, rIdx) => (
              <div key={rIdx} className="flex justify-center gap-1.5">
                {row.map((k, kIdx) => {
                  const active = (rIdx === 0 && kIdx === 3) || (rIdx === 1 && kIdx === 2);
                  return (
                    <div
                      key={k}
                      className={`flex h-7 w-7 items-center justify-center rounded-md border font-mono text-[11px] font-bold shadow ${
                        active
                          ? "border-[#38bdf8] bg-[#38bdf8]/35 text-white shadow-[0_0_12px_#38bdf8]"
                          : "border-white/15 bg-white/10 text-white/80"
                      }`}
                    >
                      {k}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between font-mono text-[10px] text-secondary">
            <span>Adaptive Unlock</span>
            <span className="text-white">Web Audio + R3F</span>
          </div>
        </div>
      );

    case "gradeflow":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#2a0c2e] via-[#130c29] to-[#0b1330] p-4">
          <div className="flex items-center justify-between">
            <span className="rounded bg-[#f472b6]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#f9a8d4]">
              CGPA PREDICTOR
            </span>
            <span className="font-mono text-xs font-black text-white">
              9.42 CGPA
            </span>
          </div>
          <svg viewBox="0 0 220 68" className="h-16 w-full">
            <defs>
              <linearGradient id="gfGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#915EFF" />
                <stop offset="100%" stopColor="#f472b6" />
              </linearGradient>
            </defs>
            <path
              d="M8 54 Q 48 44, 78 36 T 145 24 T 212 10"
              fill="none"
              stroke="url(#gfGrad)"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {[
              [8, 54],
              [78, 36],
              [145, 24],
              [212, 10],
            ].map(([cx, cy], idx) => (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r="4"
                fill="#ffffff"
                stroke="#f472b6"
                strokeWidth="2"
              />
            ))}
          </svg>
          <div className="flex items-center justify-between font-mono text-[10px]">
            <span className="rounded border border-white/10 bg-black/35 px-2 py-0.5 text-white">
              Grade O • 10.0
            </span>
            <span className="text-[#f9a8d4]">Continuous Slab Engine</span>
          </div>
        </div>
      );

    case "study":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#2b1906] via-[#150f29] to-[#0a1326] p-4">
          <div className="flex items-center justify-between">
            <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
              ADAPTIVE TIMELINE
            </span>
            <span className="font-mono text-[10px] font-bold text-[#00cea8]">
              14D STREAK
            </span>
          </div>
          <div className="space-y-1.5">
            {[
              { tag: "LEARN", title: "Dynamic Programming • 45m", color: "#f59e0b" },
              { tag: "REVIEW", title: "OS Deadlocks • 25m", color: "#00cea8" },
            ].map((task) => (
              <div
                key={task.title}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-black/40 px-2.5 py-2 text-[10px]"
              >
                <span className="truncate font-medium text-white">{task.title}</span>
                <span
                  className="ml-2 shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold"
                  style={{
                    backgroundColor: `${task.color}25`,
                    color: task.color,
                  }}
                >
                  {task.tag}
                </span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between font-mono text-[10px] text-secondary">
            <span>Supabase Auth + PDFs</span>
            <span className="text-amber-300">Auto-Replan</span>
          </div>
        </div>
      );

    case "tax":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#062419] via-[#0b1322] to-[#111827] p-4">
          <div className="flex items-center justify-between">
            <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
              FY 25-26 ENGINE
            </span>
            <span className="font-mono text-[10px] text-emerald-400">
              SEC 87A
            </span>
          </div>
          <div className="rounded-lg border border-emerald-500/35 bg-[#031c13] p-3 font-mono text-[11px] text-emerald-300 shadow-inner">
            <div className="flex justify-between">
              <span>STD DEDUCTION</span>
              <span>₹75,000</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span>NEW vs OLD</span>
              <span className="font-bold text-white">SLAB COMPARE</span>
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-emerald-400/80">
              <span>4% CESS INCLUDED</span>
              <span>READY</span>
            </div>
          </div>
          <div className="flex items-center justify-between font-mono text-[10px] text-secondary">
            <span>Retro LCD Chassis</span>
            <span className="text-emerald-300">Instant Calc</span>
          </div>
        </div>
      );
  }
};

const ProjectCard: React.FC<{
  index: number;
  project: TProject;
  disableTilt: boolean;
  onLaunch: (route: string) => void;
  onInspect: (project: TProject) => void;
}> = ({ index, project, disableTilt, onLaunch, onInspect }) => {
  return (
    <motion.div
      layout
      variants={fadeIn("up", "spring", Math.min(index * 0.12, 0.45), 0.65)}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.15 }}
      className="w-full sm:w-[350px]"
    >
      <Tilt
        glareEnable={!disableTilt}
        tiltEnable={!disableTilt}
        tiltMaxAngleX={14}
        tiltMaxAngleY={14}
        glareMaxOpacity={0.18}
        glareColor={project.accentColor}
        className="h-full"
      >
        <div
          onMouseEnter={() => playHoverTick()}
          className="group flex h-full flex-col justify-between rounded-2xl border border-white/10 bg-[#120e2b]/90 p-5 backdrop-blur-md transition-all duration-300 hover:border-white/25"
          style={{
            boxShadow: `0 12px 40px -15px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255,255,255,0.03)`,
          }}
        >
          <div>
            {/* Visual Thumbnail Stage */}
            <div className="relative h-[200px] w-full overflow-hidden rounded-xl border border-white/10">
              <ProjectPreview project={project} />
              <div className="pointer-events-none absolute left-2.5 bottom-2.5 flex items-center gap-1.5 rounded-full border border-white/15 bg-black/70 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: project.accentColor }}
                />
                <span>{project.category}</span>
              </div>
            </div>

            {/* Title & Description */}
            <div className="mt-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[20px] font-bold leading-snug text-white">
                  {project.name}
                </h3>
              </div>
              <p className="mt-2 line-clamp-3 text-[13.5px] leading-relaxed text-secondary">
                {project.description}
              </p>
            </div>

            {/* Stack Tags */}
            <div className="mt-4 flex flex-wrap gap-2">
              {project.tags.map((tag) => (
                <span
                  key={tag.name}
                  className={`rounded-md bg-white/[0.04] px-2 py-0.5 text-[12px] font-medium ${tag.color}`}
                >
                  #{tag.name}
                </span>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-5 flex items-center gap-2.5 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => {
                playClickChime();
                onLaunch(project.sourceCodeLink);
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white transition-all hover:brightness-110 active:scale-[0.98]"
              style={{
                background: `linear-gradient(135deg, ${project.accentColor}, #6d28d9)`,
                boxShadow: `0 6px 20px -6px ${project.accentColor}88`,
              }}
            >
              <span>Launch Live App</span>
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.5}
                  d="M13 7l5 5m0 0l-5 5m5-5H6"
                />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => {
                playClickChime();
                onInspect(project);
              }}
              className="rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:border-white/35 hover:bg-white/10"
            >
              Architecture
            </button>
          </div>
        </div>
      </Tilt>
    </motion.div>
  );
};

const ArchitectureModal = ({
  project,
  onClose,
  onLaunch,
}: {
  project: TProject | null;
  onClose: () => void;
  onLaunch: (route: string) => void;
}) => {
  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [project, onClose]);

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="arch-modal-title"
            className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/15 bg-[#0b081f] p-6 text-white shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: `${project.accentColor}22`,
                      color: project.accentColor,
                    }}
                  >
                    {project.category}
                  </span>
                  <span className="font-mono text-[11px] text-secondary">
                    Route: {project.sourceCodeLink}
                  </span>
                </div>
                <h3
                  id="arch-modal-title"
                  className="mt-2 text-2xl font-bold text-white"
                >
                  {project.name}
                </h3>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close architecture modal"
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-secondary transition hover:text-white"
              >
                ESC
              </button>
            </div>

            <div className="mt-5 space-y-5">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#00cea8]">
                  Problem Solved
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-white/90">
                  {project.architecture.problem}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#915EFF]">
                  System Design & Data Flow
                </h4>
                <ul className="mt-2 space-y-2">
                  {project.architecture.systemDesign.map((step, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm text-secondary"
                    >
                      <span className="mt-0.5 font-mono text-xs font-bold text-[#915EFF]">
                        0{i + 1}
                      </span>
                      <span className="leading-relaxed text-white/90">
                        {step}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#38bdf8]">
                  Tech Stack Breakdown
                </h4>
                <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {project.architecture.stackBreakdown.map((item) => (
                    <div
                      key={item.layer}
                      className="rounded-xl border border-white/10 bg-[#130f30]/80 p-3"
                    >
                      <div className="text-xs font-bold text-white">
                        {item.layer}
                      </div>
                      <div className="mt-1 text-xs leading-relaxed text-secondary">
                        {item.detail}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-secondary hover:text-white"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  playClickChime();
                  onClose();
                  onLaunch(project.sourceCodeLink);
                }}
                className="rounded-xl px-5 py-2 text-xs font-bold text-white transition hover:brightness-110"
                style={{
                  background: `linear-gradient(135deg, ${project.accentColor}, #6d28d9)`,
                }}
              >
                Launch Live App →
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const Works = () => {
  const navigate = useNavigate();
  const { classicView, prefersReducedMotion } = useExperience();
  const [selectedCategory, setSelectedCategory] = useState<
    TProjectCategory | "All"
  >("All");
  const [inspectedProject, setInspectedProject] = useState<TProject | null>(
    null
  );

  const visibleProjects = useMemo(() => {
    if (selectedCategory === "All") return projects;
    return projects.filter((p) => p.category === selectedCategory);
  }, [selectedCategory]);

  const disableTilt = classicView || prefersReducedMotion;

  return (
    <>
      <Header useMotion={true} {...config.sections.works} />

      <div className="flex w-full flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <motion.p
          variants={fadeIn("", "", 0.1, 1)}
          className="text-secondary mt-3 max-w-2xl text-[17px] leading-[30px]"
        >
          {config.sections.works.content}
        </motion.p>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onMouseEnter={() => playHoverTick()}
                onClick={() => {
                  playClickChime();
                  setSelectedCategory(category);
                }}
                className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? "border-[#00cea8] bg-[#00cea8]/20 text-white shadow-[0_0_20px_rgba(0,206,168,0.3)]"
                    : "border-white/10 bg-tertiary/80 text-secondary hover:border-white/25 hover:text-white"
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      <motion.div
        layout
        className="mt-12 flex flex-wrap justify-center gap-7 lg:justify-start"
      >
        {visibleProjects.map((project, index) => (
          <ProjectCard
            key={project.id}
            index={index}
            project={project}
            disableTilt={disableTilt}
            onLaunch={(route) => navigate(route)}
            onInspect={setInspectedProject}
          />
        ))}
      </motion.div>

      <ArchitectureModal
        project={inspectedProject}
        onClose={() => setInspectedProject(null)}
        onLaunch={(route) => navigate(route)}
      />
    </>
  );
};

export default SectionWrapper(Works, "projects");
