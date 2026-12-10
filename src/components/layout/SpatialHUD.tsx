import { useEffect, useState } from "react";
import {
  PORTFOLIO_STAGES,
  useExperience,
} from "../../context/ExperienceContext";
import { playClickChime, playHoverTick } from "../../utils/sound";

const KEYBOARD_SHORTCUTS: ReadonlyArray<{ keys: string; label: string }> = [
  { keys: "⌘K / Ctrl+K", label: "Open Command Palette" },
  { keys: "F", label: "Focus / Reset 3D Desktop" },
  { keys: "`", label: "Open 3D Monitor Terminal" },
  { keys: "H / 0", label: "Entry Portal (Hero)" },
  { keys: "A / 1", label: "About Section" },
  { keys: "T / 2", label: "Tech Constellation" },
  { keys: "P / 3", label: "Projects Arcade" },
  { keys: "R / 4", label: "The Arena (CP Stats)" },
  { keys: "C / 5", label: "Contact Beacon" },
  { keys: "V", label: "Toggle 3D / Classic View" },
  { keys: "M", label: "Mute / Unmute SFX" },
  { keys: "Esc", label: "Exit Focus / Close Modal" },
];

const SpatialHUD = () => {
  const {
    activeStage,
    singularityMode,
    classicView,
    prefersReducedMotion,
    toggleClassicView,
    jumpToStage,
  } = useExperience();
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    const onToggle = () => {
      setShortcutsOpen((prev) => !prev);
    };
    const onClose = () => {
      setShortcutsOpen(false);
    };
    window.addEventListener("raghav:toggle-shortcuts", onToggle);
    window.addEventListener("raghav:close-shortcuts", onClose);
    return () => {
      window.removeEventListener("raghav:toggle-shortcuts", onToggle);
      window.removeEventListener("raghav:close-shortcuts", onClose);
    };
  }, []);

  const currentMeta = PORTFOLIO_STAGES[activeStage] || PORTFOLIO_STAGES[0];
  const journeyCode = activeStage === 0 ? "01" : currentMeta.code;
  const isWhiteHole = singularityMode === "white";
  const showVignette = !classicView && !prefersReducedMotion && activeStage > 0;

  return (
    <>
      {/* Subtle Gravitational Vignette Pulse Synced to Singularity Polarity */}
      {showVignette && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[1] transition-opacity duration-500"
          style={{
            background: isWhiteHole
              ? "radial-gradient(circle at 50% 42%, transparent 46%, rgba(0, 206, 168, 0.14) 100%)"
              : "radial-gradient(circle at 50% 42%, transparent 46%, rgba(255, 122, 26, 0.15) 100%)",
          }}
        />
      )}

      <aside
        aria-label="Spatial Journey Progress"
        className="group/hud fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end lg:flex"
      >
        <div
          className={`flex flex-col items-end gap-2 rounded-2xl border bg-[#121110]/95 p-2.5 shadow-2xl transition-all duration-300 ${
            isWhiteHole
              ? "border-[#00cea8]/40 shadow-[0_0_24px_rgba(0,206,168,0.18)]"
              : "border-[#E8B86D]/25 shadow-[0_0_24px_rgba(255,122,26,0.15)]"
          }`}
        >
          <div className="flex items-center gap-2 border-b border-[#E8B86D]/20 pb-1.5">
            <span className="hidden text-[10px] font-medium text-[#A8A29E] group-hover/hud:inline">
              {currentMeta.label}
            </span>
            <span
              className={`font-mono text-[10px] font-bold tracking-wider ${
                isWhiteHole ? "text-[#00cea8]" : "text-[#E8B86D]"
              }`}
            >
              {journeyCode}/05
            </span>
          </div>

          {/* Singularity Mode Readout (compact in rail, full label on hover) */}
          <div className="flex items-center gap-1.5">
            <span
              className={`hidden whitespace-nowrap font-mono text-[9px] font-bold tracking-wider group-hover/hud:inline ${
                isWhiteHole ? "text-[#7dd3fc]" : "text-[#E8B86D]"
              }`}
            >
              {isWhiteHole ? "WHITE HOLE // EJECT" : "SINGULARITY // INWARD"}
            </span>
            <span
              className={`h-2 w-2 rounded-full transition-colors duration-300 ${
                isWhiteHole
                  ? "bg-[#00cea8] shadow-[0_0_10px_#00cea8]"
                  : "bg-[#FF7A1A] shadow-[0_0_10px_#FF7A1A]"
              }`}
            />
          </div>

          <div className="flex flex-col items-end gap-1.5">
            {PORTFOLIO_STAGES.map((stage) => {
              const active = activeStage === stage.index;
              return (
                <button
                  key={stage.id}
                  type="button"
                  aria-label={`Jump to ${stage.label}`}
                  onMouseEnter={() => playHoverTick()}
                  onClick={() => jumpToStage(stage.id)}
                  className={`cursor-target flex items-center justify-end gap-2 rounded-lg px-1.5 py-1 text-right transition-all ${
                    active
                      ? "bg-[#FF7A1A]/15 text-[#F5F0E6]"
                      : "text-[#A8A29E] hover:bg-white/5 hover:text-[#F5F0E6]"
                  }`}
                >
                  <span className="hidden whitespace-nowrap text-[11px] font-medium group-hover/hud:inline">
                    {stage.label}
                  </span>
                  <span className="font-mono text-[9px] opacity-75">
                    {stage.code}
                  </span>
                  <span
                    className={`h-2 w-2 rounded-full transition-all ${
                      active
                        ? isWhiteHole
                          ? "scale-125 bg-[#00cea8] shadow-[0_0_10px_#00cea8]"
                          : "scale-125 bg-[#FF7A1A] shadow-[0_0_10px_#FF7A1A]"
                        : "bg-[#E8B86D]/25"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={toggleClassicView}
            aria-label={
              classicView
                ? "Enable 3D Spatial Journey"
                : "Skip to Classic View"
            }
            title={
              classicView
                ? "Enable 3D Spatial Journey (V)"
                : "Skip to Classic View (V)"
            }
            className="cursor-target mt-1 rounded-lg border border-[#E8B86D]/25 bg-[#121110]/85 px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-wider text-[#F5F0E6] transition hover:border-[#FF7A1A] hover:bg-[#FF7A1A]/20"
          >
            <span className="group-hover/hud:hidden">
              {classicView ? "3D" : "Flat"}
            </span>
            <span className="hidden whitespace-nowrap group-hover/hud:inline">
              {classicView ? "Enable 3D Journey" : "Skip to Classic View"}
            </span>
          </button>

          <button
            type="button"
            aria-label="Toggle Keyboard Shortcuts"
            aria-expanded={shortcutsOpen}
            title="Keyboard Shortcuts (?)"
            onClick={() => {
              playClickChime();
              setShortcutsOpen((prev) => !prev);
            }}
            className="cursor-target rounded-lg border border-[#E8B86D]/25 bg-[#121110]/85 px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-wider text-[#E8B86D] transition hover:border-[#FF7A1A] hover:text-[#F5F0E6]"
          >
            <span className="group-hover/hud:hidden">?</span>
            <span className="hidden whitespace-nowrap group-hover/hud:inline">
              Shortcuts (?)
            </span>
          </button>
        </div>
      </aside>

      {shortcutsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard Shortcuts"
          onClick={() => setShortcutsOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#E8B86D]/25 bg-[#121110]/95 p-5 text-[#F5F0E6] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E8B86D]/20 pb-3">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#E8B86D]">
                Keyboard Shortcuts
              </span>
              <button
                type="button"
                aria-label="Close Keyboard Shortcuts"
                onClick={() => setShortcutsOpen(false)}
                className="cursor-target rounded border border-[#E8B86D]/25 bg-[#1A1816] px-2 py-0.5 font-mono text-[10px] text-[#E8B86D] hover:border-[#FF7A1A] hover:text-[#F5F0E6]"
              >
                ESC
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {KEYBOARD_SHORTCUTS.map((item) => (
                <div
                  key={item.keys}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <span className="text-[#B8B0A4]">{item.label}</span>
                  <kbd className="rounded border border-[#E8B86D]/25 bg-[#1A1816] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#F5F0E6]">
                    {item.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showVignette && (
        <div
          className={`pointer-events-none fixed bottom-5 left-5 z-30 hidden items-center gap-2 rounded-full border bg-[#121110]/95 px-3.5 py-1.5 font-mono text-[10px] font-bold tracking-wider transition-all duration-300 xl:flex ${
            isWhiteHole
              ? "border-[#00cea8]/50 text-[#7dd3fc] shadow-[0_0_20px_rgba(0,206,168,0.22)]"
              : "border-[#E8B86D]/25 text-[#E8B86D] shadow-[0_0_20px_rgba(255,122,26,0.22)]"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isWhiteHole
                ? "bg-[#00cea8] shadow-[0_0_8px_#00cea8]"
                : "bg-[#FF7A1A] shadow-[0_0_8px_#FF7A1A]"
            }`}
          />
          <span>
            {isWhiteHole ? "WHITE HOLE // EJECT" : "SINGULARITY // INWARD"}
          </span>
        </div>
      )}

      <div className="fixed bottom-3 left-1/2 z-30 hidden -translate-x-1/2 items-center gap-2 rounded-full border border-[#E8B86D]/25 bg-[#121110]/95 px-3 py-1.5 shadow-xl md:flex lg:hidden">
        <span
          className={`h-2 w-2 rounded-full ${
            isWhiteHole ? "bg-[#00cea8]" : "bg-[#FF7A1A]"
          }`}
        />
        <span
          className={`font-mono text-[11px] font-bold ${
            isWhiteHole ? "text-[#7dd3fc]" : "text-[#E8B86D]"
          }`}
        >
          {journeyCode}→05
        </span>
        <div className="flex items-center gap-1">
          {PORTFOLIO_STAGES.map((stage) => {
            const active = activeStage === stage.index;
            return (
              <button
                key={stage.id}
                type="button"
                aria-label={`Jump to ${stage.label}`}
                onClick={() => jumpToStage(stage.id)}
                className={`cursor-target h-2.5 rounded-full transition-all ${
                  active
                    ? isWhiteHole
                      ? "w-6 bg-[#00cea8]"
                      : "w-6 bg-[#FF7A1A]"
                    : "w-2.5 bg-[#E8B86D]/25 hover:bg-[#E8B86D]/50"
                }`}
              />
            );
          })}
        </div>
        <button
          type="button"
          aria-label={
            classicView
              ? "Enable 3D Spatial Journey"
              : "Skip to Classic View"
          }
          onClick={toggleClassicView}
          className="cursor-target ml-1 rounded-full border border-[#E8B86D]/25 bg-[#1A1816] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#F5F0E6]"
        >
          {classicView ? "3D" : "Classic"}
        </button>
      </div>
    </>
  );
};

export default SpatialHUD;
