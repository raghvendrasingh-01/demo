import {
  PORTFOLIO_STAGES,
  useExperience,
} from "../../context/ExperienceContext";
import { playHoverTick } from "../../utils/sound";

const SpatialHUD = () => {
  const {
    activeStage,
    singularityMode,
    classicView,
    prefersReducedMotion,
    toggleClassicView,
    jumpToStage,
  } = useExperience();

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
          className="pointer-events-none fixed inset-0 z-[1] transition-all duration-500"
          style={{
            background: isWhiteHole
              ? "radial-gradient(circle at 50% 42%, transparent 46%, rgba(0, 206, 168, 0.14) 100%)"
              : "radial-gradient(circle at 50% 42%, transparent 46%, rgba(255, 122, 26, 0.15) 100%)",
          }}
        />
      )}

      {/* Desktop Slim Gutter Rail (expands on hover, zero overlap with max-w-7xl) */}
      <aside
        aria-label="Spatial Journey Progress"
        className="group/hud fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end xl:flex"
      >
        <div
          className={`flex flex-col items-end gap-2 rounded-2xl border bg-[#121110]/85 p-2.5 shadow-2xl backdrop-blur-md transition-all duration-300 ${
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
              {journeyCode}/04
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
                  className={`flex items-center justify-end gap-2 rounded-lg px-1.5 py-1 text-right transition-all ${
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
            title={
              classicView
                ? "Enable 3D Spatial Journey"
                : "Skip to Classic View"
            }
            className="mt-1 rounded-lg border border-[#E8B86D]/25 bg-[#121110]/85 px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-wider text-[#F5F0E6] transition hover:border-[#FF7A1A] hover:bg-[#FF7A1A]/20"
          >
            <span className="group-hover/hud:hidden">
              {classicView ? "3D" : "Flat"}
            </span>
            <span className="hidden whitespace-nowrap group-hover/hud:inline">
              {classicView ? "Enable 3D Journey" : "Skip to Classic View"}
            </span>
          </button>
        </div>
      </aside>

      {/* Bottom-left Singularity Mode Pill during active Z-tunnel scroll */}
      {showVignette && (
        <div
          className={`pointer-events-none fixed bottom-5 left-5 z-30 hidden items-center gap-2 rounded-full border bg-[#121110]/85 px-3.5 py-1.5 font-mono text-[10px] font-bold tracking-wider backdrop-blur-md transition-all duration-300 xl:flex ${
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

      {/* Mobile / Tablet Compact Floating HUD */}
      <div className="fixed bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#E8B86D]/25 bg-[#121110]/85 px-3 py-1.5 shadow-xl backdrop-blur-md xl:hidden">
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
          {journeyCode}→04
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
                className={`h-2.5 rounded-full transition-all ${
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
          onClick={toggleClassicView}
          className="ml-1 rounded-full border border-[#E8B86D]/25 bg-[#1A1816] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#F5F0E6]"
        >
          {classicView ? "3D" : "Classic"}
        </button>
      </div>
    </>
  );
};

export default SpatialHUD;
