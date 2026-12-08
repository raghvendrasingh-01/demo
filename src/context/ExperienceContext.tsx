import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type ReactNode,
  type SetStateAction,
} from "react";
import { playPortalTransition, setSoundEnabled } from "../utils/sound";

export interface StageMeta {
  index: number;
  code: string;
  id: string;
  label: string;
}

export const PORTFOLIO_STAGES: StageMeta[] = [
  { index: 0, code: "00", id: "hero", label: "Entry Portal" },
  { index: 1, code: "01", id: "about", label: "Overview" },
  { index: 2, code: "02", id: "tech", label: "Tech Constellation" },
  { index: 3, code: "03", id: "projects", label: "Live App Arcade" },
  { index: 4, code: "04", id: "contact", label: "Orbital Beacon" },
];

export type SingularityMode = "black" | "white";

export interface ScrollMetrics {
  progress: number;
  heroProgress: number;
  velocity: number; // signed (> 0 down, < 0 up)
  targetPolarity: number; // 0 = Black Hole, 1 = White Hole
  polarity: number; // smoothed float [0..1]
}

interface ExperienceContextValue {
  soundEnabled: boolean;
  toggleSound: () => void;
  prefersReducedMotion: boolean;
  classicView: boolean;
  setClassicView: (classic: boolean) => void;
  toggleClassicView: () => void;
  activeStage: number;
  singularityMode: SingularityMode;
  scrollRef: MutableRefObject<ScrollMetrics>;
  screenFocused: boolean;
  setScreenFocused: Dispatch<SetStateAction<boolean>>;
  terminalRequestId: number;
  requestOpenTerminal: () => void;
  jumpToStage: (stageId: string) => void;
}

const fallbackScrollRef: MutableRefObject<ScrollMetrics> = {
  current: {
    progress: 0,
    heroProgress: 0,
    velocity: 0,
    targetPolarity: 0,
    polarity: 0,
  },
};

const ExperienceContext = createContext<ExperienceContextValue>({
  soundEnabled: true,
  toggleSound: () => {},
  prefersReducedMotion: false,
  classicView: false,
  setClassicView: () => {},
  toggleClassicView: () => {},
  activeStage: 0,
  singularityMode: "black",
  scrollRef: fallbackScrollRef,
  screenFocused: false,
  setScreenFocused: () => {},
  terminalRequestId: 0,
  requestOpenTerminal: () => {},
  jumpToStage: () => {},
});

export const useExperience = () => useContext(ExperienceContext);

export const ExperienceProvider = ({ children }: { children: ReactNode }) => {
  const [soundEnabledState, setSoundEnabledState] = useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );
  const [classicView, setClassicViewState] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );
  const [activeStage, setActiveStage] = useState(0);
  const [singularityMode, setSingularityMode] =
    useState<SingularityMode>("black");
  const [screenFocused, setScreenFocused] = useState(false);
  const [terminalRequestId, setTerminalRequestId] = useState(0);

  const requestOpenTerminal = useCallback(() => {
    setScreenFocused(true);
    setTerminalRequestId((prev) => prev + 1);
  }, []);

  const scrollRef = useRef<ScrollMetrics>({
    progress: 0,
    heroProgress: 0,
    velocity: 0,
    targetPolarity: 0,
    polarity: 0,
  });

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e: MediaQueryListEvent) => {
      setPrefersReducedMotion(e.matches);
      if (e.matches) {
        setClassicViewState(true);
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastScrollY = window.scrollY;

    const updateScroll = () => {
      rafId = 0;
      const y = window.scrollY;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const progress = Math.min(1, Math.max(0, y / maxScroll));
      const heroEl = document.getElementById("hero");
      const heroPinTravel =
        heroEl && heroEl.offsetHeight > window.innerHeight * 1.1
          ? heroEl.offsetHeight - window.innerHeight
          : window.innerHeight * 0.85;
      const heroSpan = Math.max(1, heroPinTravel);
      const heroProgress = Math.min(1, Math.max(0, y / heroSpan));
      const rawVel = (y - lastScrollY) / Math.max(1, window.innerHeight);
      lastScrollY = y;

      const smoothedVel = Math.max(
        -0.5,
        Math.min(0.5, scrollRef.current.velocity * 0.4 + rawVel * 0.6)
      );

      let nextTargetPolarity = scrollRef.current.targetPolarity;
      if (progress < 0.02) {
        nextTargetPolarity = 0;
      } else if (rawVel > 0.006) {
        nextTargetPolarity = 0;
      } else if (rawVel < -0.006) {
        nextTargetPolarity = 1;
      }

      scrollRef.current.progress = progress;
      scrollRef.current.heroProgress = heroProgress;
      scrollRef.current.velocity = smoothedVel;
      scrollRef.current.targetPolarity = nextTargetPolarity;

      const nextMode: SingularityMode =
        nextTargetPolarity >= 0.5 ? "white" : "black";
      setSingularityMode((prev) => (prev !== nextMode ? nextMode : prev));

      if (y > heroSpan * 0.45) {
        setScreenFocused((prev) => (prev ? false : prev));
      }

      // Determine active stage from section positions
      const probeY = window.innerHeight * 0.42;
      let nextStage = 0;
      const orderedIds = ["about", "tech", "projects", "contact"];
      for (let i = 0; i < orderedIds.length; i++) {
        const el = document.getElementById(orderedIds[i]);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= probeY) {
            nextStage = i + 1;
          }
        }
      }
      setActiveStage((prev) => (prev !== nextStage ? nextStage : prev));
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScroll);
      }
    };

    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabledState((prev) => {
      const next = !prev;
      setSoundEnabled(next);
      return next;
    });
  }, []);

  const setClassicView = useCallback((classic: boolean) => {
    setClassicViewState(classic);
  }, []);

  const toggleClassicView = useCallback(() => {
    setClassicViewState((prev) => !prev);
  }, []);

  const jumpToStage = useCallback(
    (stageId: string) => {
      playPortalTransition();
      const behavior: ScrollBehavior =
        classicView || prefersReducedMotion ? "auto" : "smooth";

      if (stageId === "hero" || stageId === "top") {
        window.scrollTo({ top: 0, behavior });
        return;
      }

      const target = document.getElementById(stageId);
      if (target) {
        target.scrollIntoView({ behavior, block: "start" });
      }
    },
    [classicView, prefersReducedMotion]
  );

  return (
    <ExperienceContext.Provider
      value={{
        soundEnabled: soundEnabledState,
        toggleSound,
        prefersReducedMotion,
        classicView,
        setClassicView,
        toggleClassicView,
        activeStage,
        singularityMode,
        scrollRef,
        screenFocused,
        setScreenFocused,
        terminalRequestId,
        requestOpenTerminal,
        jumpToStage,
      }}
    >
      {children}
    </ExperienceContext.Provider>
  );
};
