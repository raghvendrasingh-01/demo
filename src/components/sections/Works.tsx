import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { SectionWrapper } from "../../hoc";
import { projects } from "../../constants";
import { fadeIn } from "../../utils/motion";
import { config } from "../../constants/config";
import { Header } from "../atoms/Header";
import { SpotlightCard } from "../atoms/SpotlightCard";
import type { TProject, TProjectCategory } from "../../types";
import { useExperienceControls } from "../../context/ExperienceContext";
import { playClickChime, playHoverTick } from "../../utils/sound";
import { showToast } from "../../utils/toast";

const CATEGORIES: (TProjectCategory | "All")[] = [
  "All",
  "AI / ML",
  "Interactive 3D",
  "Productivity",
];

const GITHUB_BASE_URL = "https://github.com/raghvendrasingh-01";

const ProjectPreview = ({ project }: { project: TProject }) => {
  switch (project.previewId) {
    case "pulse":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#1C150E] via-[#121110] to-[#09090B] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="shrink-0 whitespace-nowrap rounded border border-[#E8B86D]/20 bg-[#1A1816] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#E8B86D]">
              DEADLINE RADAR
            </span>
            <span className="truncate whitespace-nowrap font-mono text-[9.5px] text-[#FF7A1A]">
              AI ENGINE
            </span>
          </div>
          <div className="space-y-2">
            {[
              { label: "System Design Draft", risk: "CRITICAL", pct: "88%", color: "#f43f5e" },
              { label: "FastAPI /ai/schedule", risk: "ON TRACK", pct: "64%", color: "#FF7A1A" },
              { label: "Interview Prep Block", risk: "LOCKED IN", pct: "95%", color: "#E8B86D" },
            ].map((row) => (
              <div
                key={row.label}
                className="rounded-lg border border-[#E8B86D]/20 bg-[#09090B]/60 px-2.5 py-1.5"
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className="truncate font-medium text-[#F5F0E6]">{row.label}</span>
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
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#181410] via-[#121110] to-[#09090B] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="shrink-0 whitespace-nowrap rounded border border-[#E8B86D]/20 bg-[#1A1816] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#E8B86D]">
              SEMANTIC MATCH
            </span>
            <span className="truncate whitespace-nowrap font-mono text-[9.5px] text-[#B8B0A4]">
              MiniLM-L6-v2
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-[#FF7A1A]/40 bg-[#09090B]/60">
              <div className="text-center">
                <div className="font-display text-xl font-black text-[#F5F0E6]">87%</div>
                <div className="text-[9px] uppercase text-[#E8B86D]">Score</div>
              </div>
            </div>
            <div className="flex flex-1 flex-wrap gap-1.5">
              {["FastAPI ✓", "React ✓", "NLP ✓", "TypeScript ✓", "+ Docker"].map(
                (chip) => (
                  <span
                    key={chip}
                    className={`rounded-md border px-2 py-0.5 font-mono text-[10px] ${
                      chip.startsWith("+")
                        ? "border-[#FF7A1A]/40 bg-[#FF7A1A]/15 text-[#FF7A1A]"
                        : "border-[#E8B86D]/25 bg-[#1A1816] text-[#E8B86D]"
                    }`}
                  >
                    {chip}
                  </span>
                )
              )}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E8B86D]/20 bg-[#09090B]/60 px-3 py-1.5 font-mono text-[10px] text-[#B8B0A4]">
            <span className="truncate">RAG Career Coach</span>
            <span className="shrink-0 whitespace-nowrap text-[#FF7A1A]">READY</span>
          </div>
        </div>
      );

    case "typing":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#191511] via-[#121110] to-[#09090B] p-4">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
            <span className="truncate text-[#E8B86D]">3D MATRIX</span>
            <span className="shrink-0 whitespace-nowrap rounded border border-[#E8B86D]/20 bg-[#1A1816] px-2 py-0.5 text-[#FF7A1A]">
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
                          ? "border-[#FF7A1A] bg-[#FF7A1A]/30 text-[#F5F0E6] shadow-[0_0_12px_rgba(255,122,26,0.5)]"
                          : "border-[#E8B86D]/20 bg-[#1A1816] text-[#D6CFC2]"
                      }`}
                    >
                      {k}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#B8B0A4]">
            <span className="truncate">Adaptive Unlock</span>
            <span className="shrink-0 whitespace-nowrap text-[#F5F0E6]">Web Audio</span>
          </div>
        </div>
      );

    case "gradeflow":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#1B140E] via-[#121110] to-[#09090B] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate whitespace-nowrap rounded border border-[#E8B86D]/20 bg-[#1A1816] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#E8B86D]">
              CGPA CURVE
            </span>
            <span className="shrink-0 whitespace-nowrap font-mono text-xs font-black text-[#F5F0E6]">
              9.42 CGPA
            </span>
          </div>
          <svg viewBox="0 0 220 68" className="h-16 w-full">
            <defs>
              <linearGradient id="gfGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#FF7A1A" />
                <stop offset="100%" stopColor="#E8B86D" />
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
                fill="#F5F0E6"
                stroke="#FF7A1A"
                strokeWidth="2"
              />
            ))}
          </svg>
          <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
            <span className="shrink-0 whitespace-nowrap rounded border border-[#E8B86D]/20 bg-[#1A1816] px-2 py-0.5 text-[#F5F0E6]">
              Grade O • 10.0
            </span>
            <span className="truncate whitespace-nowrap text-[#E8B86D]">Slab Engine</span>
          </div>
        </div>
      );

    case "study":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#21170C] via-[#121110] to-[#09090B] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate whitespace-nowrap rounded border border-[#E8B86D]/20 bg-[#1A1816] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#E8B86D]">
              STUDY PLAN
            </span>
            <span className="shrink-0 whitespace-nowrap font-mono text-[10px] font-bold text-[#FF7A1A]">
              14D STREAK
            </span>
          </div>
          <div className="space-y-1.5">
            {[
              { tag: "LEARN", title: "Dynamic Programming • 45m", color: "#FF7A1A" },
              { tag: "REVIEW", title: "OS Deadlocks • 25m", color: "#E8B86D" },
            ].map((task) => (
              <div
                key={task.title}
                className="flex items-center justify-between rounded-lg border border-[#E8B86D]/20 bg-[#09090B]/60 px-2.5 py-2 text-[10px]"
              >
                <span className="truncate font-medium text-[#F5F0E6]">{task.title}</span>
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
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#B8B0A4]">
            <span className="truncate">Supabase + PDFs</span>
            <span className="shrink-0 whitespace-nowrap text-[#E8B86D]">Auto-Replan</span>
          </div>
        </div>
      );

    case "tax":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#171410] via-[#121110] to-[#09090B] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate whitespace-nowrap rounded border border-[#E8B86D]/20 bg-[#1A1816] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#E8B86D]">
              FY 25-26 ENGINE
            </span>
            <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-[#FF7A1A]">
              SEC 87A
            </span>
          </div>
          <div className="rounded-lg border border-[#E8B86D]/25 bg-[#0E0D0C] p-3 font-mono text-[11px] text-[#E8B86D] shadow-inner">
            <div className="flex justify-between">
              <span>STD DEDUCTION</span>
              <span>₹75,000</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span>NEW vs OLD</span>
              <span className="font-bold text-[#F5F0E6]">SLAB COMPARE</span>
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-[#FF7A1A]">
              <span>4% CESS INCLUDED</span>
              <span>READY</span>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#B8B0A4]">
            <span className="truncate">Retro LCD Chassis</span>
            <span className="shrink-0 whitespace-nowrap text-[#E8B86D]">Instant Calc</span>
          </div>
        </div>
      );
  }
};

const ProjectActions = ({
  project,
  compact,
  onLaunch,
  onInspect,
}: {
  project: TProject;
  compact: boolean;
  onLaunch: (route: string) => void;
  onInspect: (project: TProject) => void;
}) => {
  const repoHref =
    project.architecture.repoLink || project.liveUrl || GITHUB_BASE_URL;

  return (
    <div className="mt-5 flex flex-wrap items-center gap-1.5 border-t border-[#E8B86D]/20 pt-4">
      <a
        href={project.liveUrl}
        target="_blank"
        rel="noopener noreferrer"
        data-cursor-label="Open"
        onClick={(e) => {
          e.preventDefault();
          playClickChime();
          onLaunch(project.liveUrl);
        }}
        className={`cursor-target flex items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-[#FF7A1A] font-semibold text-[#09090B] shadow-[0_0_20px_rgba(255,122,26,0.28)] transition-all hover:bg-[#ff8f3d] active:scale-[0.98] ${
          compact ? "flex-1 px-2.5 py-2 text-[11px]" : "flex-1 px-3 py-2 text-[11px]"
        }`}
      >
        <span>Launch Live</span>
        <svg
          className="h-3 w-3 shrink-0"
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
      </a>

      <button
        type="button"
        data-cursor-label="Specs"
        onClick={() => {
          playClickChime();
          onInspect(project);
        }}
        className="cursor-target whitespace-nowrap rounded-xl border border-[#E8B86D]/25 bg-[#1A1816] px-2.5 py-2 font-mono text-[11px] font-semibold text-[#F5F0E6] transition hover:border-[#FF7A1A]"
      >
        Architecture
      </button>

      <a
        href={repoHref}
        target="_blank"
        rel="noopener noreferrer"
        data-cursor-label="GitHub"
        onClick={() => playClickChime()}
        className="cursor-target whitespace-nowrap rounded-xl border border-[#F5F0E6]/15 bg-[#121110] px-2.5 py-2 font-mono text-[11px] font-semibold text-[#E8B86D] transition hover:border-[#FF7A1A] hover:text-[#F5F0E6]"
      >
        GitHub
      </a>
    </div>
  );
};

const ProjectBentoCard = ({
  index,
  project,
  isSplit,
  spanClass,
  disableMotionEffects,
  onLaunch,
  onInspect,
}: {
  index: number;
  project: TProject;
  isSplit: boolean;
  spanClass: string;
  disableMotionEffects: boolean;
  onLaunch: (route: string) => void;
  onInspect: (project: TProject) => void;
}) => (
    <motion.div
      variants={fadeIn("up", "tween", Math.min(index * 0.04, 0.16), 0.3)}
      initial={disableMotionEffects ? "show" : false}
      animate="show"
      className={`${spanClass} h-full`}
    >
      <SpotlightCard
        lift={!disableMotionEffects}
        disabled={disableMotionEffects}
        onMouseEnter={() => playHoverTick()}
        className="group flex h-full flex-col justify-between p-5"
        style={{
          boxShadow:
            "0 12px 40px -15px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(232,184,109,0.04)",
        }}
      >
        {isSplit ? (
          <div className="relative z-10 flex h-full flex-col gap-5 lg:flex-row">
            <div className="relative min-h-[210px] overflow-hidden rounded-xl border border-[#E8B86D]/20 lg:min-h-[260px] lg:w-[48%] lg:shrink-0">
              <ProjectPreview project={project} />
            </div>

            <div className="flex flex-1 flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FF7A1A]">
                    Flagship 0{index + 1} • {project.category}
                  </span>
                  <span className="rounded-full border border-[#E8B86D]/20 bg-[#1A1816] px-2 py-0.5 font-mono text-[10px] text-[#E8B86D]">
                    {project.badge}
                  </span>
                </div>

                <h3 className="font-display mt-2.5 text-[21px] font-bold leading-snug text-[#F5F0E6]">
                  {project.name}
                </h3>

                <p className="mt-2 line-clamp-4 text-[13.5px] leading-relaxed text-[#B8B0A4]">
                  {project.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {project.tags.map((tag) => (
                    <span
                      key={tag.name}
                      className="rounded-md border border-[#E8B86D]/20 bg-[#1A1816] px-2 py-0.5 font-mono text-[11px] font-medium text-[#E8B86D]"
                    >
                      #{tag.name}
                    </span>
                  ))}
                </div>
              </div>

              <ProjectActions
                project={project}
                compact={false}
                onLaunch={onLaunch}
                onInspect={onInspect}
              />
            </div>
          </div>
        ) : (
          <div className="relative z-10 flex h-full flex-col justify-between">
            <div>
              <div className="relative h-[185px] w-full overflow-hidden rounded-xl border border-[#E8B86D]/20">
                <ProjectPreview project={project} />
              </div>

              <div className="mt-4">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E8B86D]/20 bg-[#1A1816] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#E8B86D]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF7A1A]" />
                  <span>{project.category}</span>
                </div>
                <h3 className="font-display mt-2.5 text-[18px] font-bold leading-snug text-[#F5F0E6]">
                  {project.name}
                </h3>
                <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-[#B8B0A4]">
                  {project.description}
                </p>
              </div>

              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {project.tags.map((tag) => (
                  <span
                    key={tag.name}
                    className="rounded-md border border-[#E8B86D]/20 bg-[#1A1816] px-2 py-0.5 font-mono text-[11px] font-medium text-[#E8B86D]"
                  >
                    #{tag.name}
                  </span>
                ))}
              </div>
            </div>

            <ProjectActions
              project={project}
              compact={true}
              onLaunch={onLaunch}
              onInspect={onInspect}
            />
          </div>
        )}
      </SpotlightCard>
    </motion.div>
);

const MOBILE_STACK_TOP = [
  "top-20",
  "top-24",
  "top-28",
  "top-32",
  "top-36",
  "top-40",
];

const MobileProjectStackCard = ({
  index,
  total,
  project,
  onLaunch,
  onInspect,
}: {
  index: number;
  total: number;
  project: TProject;
  onLaunch: (route: string) => void;
  onInspect: (project: TProject) => void;
}) => {
  const depthOffset = Math.max(0, total - 1 - index);
  const scale = Math.max(0.92, 1 - depthOffset * 0.015);
  const topClass = MOBILE_STACK_TOP[Math.min(index, MOBILE_STACK_TOP.length - 1)];

  return (
    <div
      className={`sticky ${topClass}`}
      style={{
        zIndex: index + 1,
        transform: `scale(${scale})`,
        transformOrigin: "top center",
      }}
    >
      <div className="flex flex-col justify-between rounded-2xl border border-[#E8B86D]/25 bg-[#121110] p-4 shadow-[0_-12px_36px_rgba(0,0,0,0.88),0_18px_40px_rgba(0,0,0,0.78)]">
        <div>
          <div className="relative h-[180px] w-full overflow-hidden rounded-xl border border-[#E8B86D]/20">
            <ProjectPreview project={project} />
          </div>

          <div className="mt-3.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E8B86D]/20 bg-[#1A1816] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#E8B86D]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FF7A1A]" />
              <span>{project.category}</span>
            </div>
            <h3 className="font-display mt-2 text-[19px] font-bold leading-snug text-[#F5F0E6]">
              {project.name}
            </h3>
            <p className="mt-1.5 line-clamp-3 text-[13px] leading-relaxed text-[#B8B0A4]">
              {project.description}
            </p>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {project.tags.map((tag) => (
              <span
                key={tag.name}
                className="rounded-md border border-[#E8B86D]/20 bg-[#1A1816] px-2 py-0.5 font-mono text-[11px] font-medium text-[#E8B86D]"
              >
                #{tag.name}
              </span>
            ))}
          </div>
        </div>

        <ProjectActions
          project={project}
          compact={true}
          onLaunch={onLaunch}
          onInspect={onInspect}
        />
      </div>
    </div>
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
  const [activeLayer, setActiveLayer] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setActiveLayer(null);
    setCopiedUrl(false);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }, [project]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!project) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [project, onClose]);

  const handleCopyUrl = () => {
    if (!project) return;
    const url = project.liveUrl;
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast("Project URL copied to clipboard", "success");
    playClickChime();
    setCopiedUrl(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedUrl(false);
      copyTimerRef.current = null;
    }, 1800);
  };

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
            className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#E8B86D]/25 bg-[#121110] p-6 text-[#F5F0E6] shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E8B86D]/20 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-[#E8B86D]/20 bg-[#1A1816] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#E8B86D]">
                    {project.category}
                  </span>
                  <span className="truncate font-mono text-[11px] text-[#A8A29E]">
                    {project.liveUrl}
                  </span>
                </div>
                <h3
                  id="arch-modal-title"
                  className="font-display mt-2 text-2xl font-bold text-[#F5F0E6]"
                >
                  {project.name}
                </h3>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close architecture modal"
                className="cursor-target rounded-lg border border-[#E8B86D]/25 bg-[#1A1816] px-3 py-1.5 font-mono text-xs font-semibold text-[#E8B86D] transition hover:border-[#FF7A1A] hover:text-[#F5F0E6]"
              >
                ESC
              </button>
            </div>

            <div className="mt-5 space-y-5">
              <div>
                <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#E8B86D]">
                  Problem Solved
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-[#B8B0A4]">
                  {project.architecture.problem}
                </p>
              </div>

              <div>
                <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#E8B86D]">
                  System Pipeline Flow
                </h4>
                <div className="mt-2 flex items-center gap-2 overflow-x-auto pb-1">
                  {project.architecture.stackBreakdown.map((item, idx) => {
                    const active = activeLayer === item.layer;
                    return (
                      <Fragment key={item.layer}>
                        <button
                          type="button"
                          onMouseEnter={() => {
                            playHoverTick();
                            setActiveLayer(item.layer);
                          }}
                          onClick={() => {
                            playHoverTick();
                            setActiveLayer((prev) =>
                              prev === item.layer ? null : item.layer
                            );
                          }}
                          className={`cursor-target shrink-0 rounded-lg border px-3 py-1.5 font-mono text-[11px] font-semibold transition-all ${
                            active
                              ? "border-[#FF7A1A] bg-[#FF7A1A]/15 text-[#F5F0E6]"
                              : "border-[#E8B86D]/25 bg-[#1A1816] text-[#B8B0A4] hover:border-[#FF7A1A]/60 hover:text-[#F5F0E6]"
                          }`}
                        >
                          {item.layer}
                        </button>
                        {idx < project.architecture.stackBreakdown.length - 1 && (
                          <span className="shrink-0 font-mono text-xs text-[#E8B86D]/40">
                            →
                          </span>
                        )}
                      </Fragment>
                    );
                  })}
                </div>
              </div>

              <div>
                <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF7A1A]">
                  System Design &amp; Data Flow
                </h4>
                <ul className="mt-2 space-y-2">
                  {project.architecture.systemDesign.map((step, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 rounded-xl border border-[#E8B86D]/20 bg-[#1A1816]/90 p-3 text-sm text-[#B8B0A4]"
                    >
                      <span className="mt-0.5 font-mono text-xs font-bold text-[#FF7A1A]">
                        0{i + 1}
                      </span>
                      <span className="leading-relaxed text-[#F5F0E6]/90">
                        {step}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#E8B86D]">
                  Tech Stack Breakdown
                </h4>
                <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {project.architecture.stackBreakdown.map((item) => {
                    const highlighted = activeLayer === item.layer;
                    return (
                      <div
                        key={item.layer}
                        onMouseEnter={() => {
                          playHoverTick();
                          setActiveLayer(item.layer);
                        }}
                        className={`rounded-xl border bg-[#1A1816]/90 p-3 transition-all ${
                          highlighted
                            ? "border-[#FF7A1A]/80 shadow-[0_0_24px_rgba(255,122,26,0.16)]"
                            : "border-[#E8B86D]/20"
                        }`}
                      >
                        <div className="font-display text-xs font-bold text-[#F5F0E6]">
                          {item.layer}
                        </div>
                        <div className="mt-1 text-xs leading-relaxed text-[#B8B0A4]">
                          {item.detail}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8B86D]/20 pt-4">
              <button
                type="button"
                data-cursor-label="Copy"
                onClick={handleCopyUrl}
                className={`cursor-target rounded-xl border px-4 py-2 font-mono text-xs font-semibold transition ${
                  copiedUrl
                    ? "border-[#00CEA8]/60 bg-[#00CEA8]/15 text-[#00CEA8]"
                    : "border-[#E8B86D]/25 bg-[#1A1816] text-[#E8B86D] hover:border-[#FF7A1A] hover:text-[#F5F0E6]"
                }`}
              >
                {copiedUrl ? "Copied ✓" : "Copy Live URL"}
              </button>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="cursor-target rounded-xl border border-[#E8B86D]/25 px-4 py-2 font-mono text-xs font-semibold text-[#A8A29E] transition hover:border-[#FF7A1A] hover:text-[#F5F0E6]"
                >
                  Close
                </button>
                <button
                  type="button"
                  data-cursor-label="Open"
                  onClick={() => {
                    playClickChime();
                    onClose();
                    onLaunch(project.liveUrl);
                  }}
                  className="cursor-target rounded-xl bg-[#FF7A1A] px-5 py-2 text-xs font-semibold text-[#09090B] shadow-[0_0_20px_rgba(255,122,26,0.3)] transition hover:bg-[#ff8f3d]"
                >
                  Launch Live App -&gt;
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const Works = () => {
  const { classicView, prefersReducedMotion } = useExperienceControls();
  const [selectedCategory, setSelectedCategory] = useState<
    TProjectCategory | "All"
  >("All");
  const [inspectedProject, setInspectedProject] = useState<TProject | null>(
    null
  );

  const launchExternal = (url: string) => {
    if (/^https?:\/\//i.test(url)) {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  const visibleProjects = useMemo(() => {
    if (selectedCategory === "All") return projects;
    return projects.filter((p) => p.category === selectedCategory);
  }, [selectedCategory]);

  const flagshipCount = useMemo(
    () =>
      visibleProjects.filter(
        (p) => p.previewId === "pulse" || p.previewId === "resume"
      ).length,
    [visibleProjects]
  );

  const standardCount = visibleProjects.length - flagshipCount;

  const getSpanClass = (project: TProject) => {
    const isFlagship =
      project.previewId === "pulse" || project.previewId === "resume";
    if (isFlagship) {
      return flagshipCount === 1
        ? "col-span-12 lg:col-span-12"
        : "col-span-12 lg:col-span-6";
    }
    if (standardCount <= 2) return "col-span-12 md:col-span-6 lg:col-span-6";
    if (standardCount === 3) return "col-span-12 md:col-span-6 lg:col-span-4";
    return "col-span-12 md:col-span-6 lg:col-span-3";
  };

  const disableMotionEffects = classicView || prefersReducedMotion;

  return (
    <>
      <Header useMotion={true} {...config.sections.works} />

      <div className="flex w-full flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <motion.p
          variants={fadeIn("", "", 0.1, 1)}
          className="mt-3 max-w-2xl text-[17px] leading-[30px] text-[#B8B0A4]"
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
                className={`cursor-target rounded-full border px-4 py-1.5 font-mono text-xs font-semibold transition-all ${
                  active
                    ? "border-[#FF7A1A] bg-[#FF7A1A]/20 text-[#F5F0E6] shadow-[0_0_20px_rgba(255,122,26,0.3)]"
                    : "border-[#E8B86D]/20 bg-[#121110]/90 text-[#B8B0A4] hover:border-[#FF7A1A]/60 hover:text-[#F5F0E6]"
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-12 hidden grid-cols-12 gap-6 md:grid">
        {visibleProjects.map((project, index) => {
          const isFlagship =
            project.previewId === "pulse" || project.previewId === "resume";
          return (
            <ProjectBentoCard
              key={project.id}
              index={index}
              project={project}
              isSplit={isFlagship}
              spanClass={getSpanClass(project)}
              disableMotionEffects={disableMotionEffects}
              onLaunch={launchExternal}
              onInspect={setInspectedProject}
            />
          );
        })}
      </div>

      <div className="mt-10 flex flex-col gap-6 pb-8 md:hidden">
        {visibleProjects.map((project, index) => (
          <MobileProjectStackCard
            key={project.id}
            index={index}
            total={visibleProjects.length}
            project={project}
            onLaunch={launchExternal}
            onInspect={setInspectedProject}
          />
        ))}
      </div>

      <ArchitectureModal
        project={inspectedProject}
        onClose={() => setInspectedProject(null)}
        onLaunch={launchExternal}
      />
    </>
  );
};

export default SectionWrapper(Works, "projects");
