import { config } from "../../constants/config";
import { useExperience } from "../../context/ExperienceContext";
import { playClickChime } from "../../utils/sound";

const NAV_ITEMS = [
  { id: "about", label: "About", stageIndex: 1 },
  { id: "projects", label: "Projects", stageIndex: 3 },
  { id: "arena", label: "Arena", stageIndex: 4 },
  { id: "contact", label: "Contact", stageIndex: 5 },
] as const;

const MobileNavBar = () => {
  const { activeStage, jumpToStage } = useExperience();

  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E8B86D]/20 bg-[#0E0D0C]/95 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid grid-cols-5 items-center px-2 py-1.5">
        {NAV_ITEMS.map((item) => {
          const active = activeStage === item.stageIndex;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playClickChime();
                jumpToStage(item.id);
              }}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-1 font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                active ? "text-[#FF7A1A]" : "text-[#B8B0A4] active:text-[#F5F0E6]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full transition-colors ${
                  active ? "bg-[#FF7A1A]" : "bg-[#E8B86D]/25"
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}

        <a
          href={config.html.resumeUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => playClickChime()}
          className="flex min-h-[44px] flex-col items-center justify-center gap-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#E8B86D] active:text-[#FF7A1A]"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#E8B86D]" />
          <span>CV ↗</span>
        </a>
      </div>
    </nav>
  );
};

export default MobileNavBar;
