import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type ReactNode,
  type SetStateAction,
} from "react";
import { playPortalTransition, setSoundEnabled } from "../utils/sound";
import { computeStageFlatTargetY } from "../utils/spatialZones";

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
  { index: 4, code: "04", id: "arena", label: "The Arena" },
  { index: 5, code: "05", id: "contact", label: "Orbital Beacon" },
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
  isMobile: boolean;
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

const ExperienceControlsContext = createContext<
  Omit<ExperienceContextValue, "activeStage" | "singularityMode">
>({
  soundEnabled: true,
  toggleSound: () => {},
  prefersReducedMotion: false,
  isMobile: false,
  classicView: false,
  setClassicView: () => {},
  toggleClassicView: () => {},
  scrollRef: fallbackScrollRef,
  screenFocused: false,
  setScreenFocused: () => {},
  terminalRequestId: 0,
  requestOpenTerminal: () => {},
  jumpToStage: () => {},
});

const ExperienceSingularityContext = createContext<SingularityMode>("black");

const ExperienceContext = createContext<ExperienceContextValue>({
  soundEnabled: true,
  toggleSound: () => {},
  prefersReducedMotion: false,
  isMobile: false,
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

export const useExperienceControls = () =>
  useContext(ExperienceControlsContext);

export const useSingularityMode = () =>
  useContext(ExperienceSingularityContext);

export const useExperience = () => useContext(ExperienceContext);

export const ExperienceProvider = ({ children }: { children: ReactNode }) => {
  const [soundEnabledState, setSoundEnabledState] = useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(max-width: 767px)").matches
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
  const jumpCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      jumpCleanupRef.current?.();
    };
  }, []);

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
    const mobileMq = window.matchMedia("(max-width: 767px)");
    setIsMobile(mobileMq.matches);
    const onMobileChange = (e: MediaQueryListEvent) => {
      setIsMobile(e.matches);
    };
    mobileMq.addEventListener("change", onMobileChange);
    return () => mobileMq.removeEventListener("change", onMobileChange);
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastScrollY = window.scrollY;
    let dirAccum = 0;

    const syncScrollMetrics = () => {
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
      const dy = y - lastScrollY;
      const rawVel = dy / Math.max(1, window.innerHeight);
      lastScrollY = y;

      if (dy !== 0) {
        dirAccum = Math.sign(dy) === Math.sign(dirAccum) ? dirAccum + dy : dy;
      }

      const smoothedVel = Math.max(
        -0.5,
        Math.min(0.5, scrollRef.current.velocity * 0.45 + rawVel * 0.55)
      );

      let nextTargetPolarity = scrollRef.current.targetPolarity;
      if (progress < 0.02) {
        nextTargetPolarity = 0;
        dirAccum = 0;
      } else if (dirAccum > 10 || rawVel > 0.008) {
        nextTargetPolarity = 0;
      } else if (dirAccum < -10 || rawVel < -0.008) {
        nextTargetPolarity = 1;
      }

      scrollRef.current.progress = progress;
      scrollRef.current.heroProgress = heroProgress;
      scrollRef.current.velocity = smoothedVel;
      scrollRef.current.targetPolarity = nextTargetPolarity;
      return { y, maxScroll, heroSpan, nextTargetPolarity };
    };

    const updateUI = () => {
      rafId = 0;
      const { y, maxScroll, heroSpan, nextTargetPolarity } = syncScrollMetrics();

      const nextMode: SingularityMode =
        nextTargetPolarity >= 0.5 ? "white" : "black";
      setSingularityMode((prev) => (prev !== nextMode ? nextMode : prev));

      if (y > heroSpan * 0.45) {
        setScreenFocused((prev) => (prev ? false : prev));
      }

      // Determine active stage from section positions
      const probeY = window.innerHeight * 0.78;
      let nextStage = 0;
      const orderedIds = ["about", "tech", "projects", "arena", "contact"];
      for (let i = 0; i < orderedIds.length; i++) {
        const el = document.getElementById(orderedIds[i]);
        if (el) {
          const measureEl =
            el.closest<HTMLElement>("[data-spatial-wrapper]") ?? el;
          const rect = measureEl.getBoundingClientRect();
          if (rect.top <= probeY) {
            nextStage = i + 1;
          }
        }
      }
      if (y >= maxScroll - 4) {
        nextStage = orderedIds.length;
      }
      setActiveStage((prev) => (prev !== nextStage ? nextStage : prev));
    };

    const onScroll = () => {
      syncScrollMetrics();
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateUI);
      }
    };

    updateUI();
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
      setScreenFocused(false);
      jumpCleanupRef.current?.();
      jumpCleanupRef.current = null;

      const isInstant = classicView || prefersReducedMotion || isMobile;
      const vh = window.innerHeight;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
      let targetY = 0;

      if (stageId !== "hero" && stageId !== "top") {
        const target = document.getElementById(stageId);
        if (!target) return;

        const wrapper =
          target.closest<HTMLElement>("[data-spatial-wrapper]") ?? target;
        const rect = wrapper.getBoundingClientRect();
        const docTop = rect.top + window.scrollY;
        const height = wrapper.offsetHeight || rect.height;

        if (isInstant) {
          targetY = Math.min(
            maxScroll,
            Math.max(0, Math.round(docTop - (isMobile ? 64 : 16)))
          );
        } else {
          const disableExit = wrapper.dataset.spatialDisableExit === "true";
          const computed = computeStageFlatTargetY(
            docTop,
            height,
            vh,
            disableExit
          );
          targetY = Math.min(maxScroll, Math.max(0, Math.round(computed)));
        }
      }

      if (isInstant) {
        window.scrollTo({
          top: targetY,
          behavior: isMobile && !prefersReducedMotion ? "smooth" : "auto",
        });
        window.requestAnimationFrame(() => {
          window.dispatchEvent(
            new CustomEvent("raghav:spatial-jump", {
              detail: { active: false },
            })
          );
        });
        return;
      }

      let cancelled = false;
      let rafId = 0;
      const startY = window.scrollY;
      const distance = Math.abs(targetY - startY);
      const duration =
        distance < 4
          ? 0
          : Math.min(1250, Math.max(600, 450 + distance * 0.095));
      const startTime = performance.now();

      const cleanup = () => {
        if (cancelled) return;
        cancelled = true;
        if (rafId) window.cancelAnimationFrame(rafId);
        window.removeEventListener("wheel", abortJump);
        window.removeEventListener("touchstart", abortJump);
        window.removeEventListener("keydown", onKeyAbort);
        jumpCleanupRef.current = null;
      };

      const abortJump = () => {
        cleanup();
        window.dispatchEvent(
          new CustomEvent("raghav:spatial-jump", { detail: { active: false } })
        );
      };

      const onKeyAbort = (e: KeyboardEvent) => {
        if (
          [
            "ArrowUp",
            "ArrowDown",
            "PageUp",
            "PageDown",
            "Home",
            "End",
            " ",
          ].includes(e.key)
        ) {
          abortJump();
        }
      };

      const finishAtTarget = () => {
        if (cancelled) return;
        cleanup();
        if (Math.abs(window.scrollY - targetY) > 1) {
          window.scrollTo({ top: targetY, behavior: "auto" });
        }
        window.dispatchEvent(new Event("scroll"));
        window.requestAnimationFrame(() => {
          window.dispatchEvent(new Event("scroll"));
          window.dispatchEvent(
            new CustomEvent("raghav:spatial-jump", {
              detail: { active: false },
            })
          );
        });
      };

      if (duration === 0) {
        finishAtTarget();
        return;
      }

      window.addEventListener("wheel", abortJump, { passive: true, once: true });
      window.addEventListener("touchstart", abortJump, {
        passive: true,
        once: true,
      });
      window.addEventListener("keydown", onKeyAbort, { passive: true });
      jumpCleanupRef.current = cleanup;

      window.dispatchEvent(
        new CustomEvent("raghav:spatial-jump", { detail: { active: true } })
      );

      const tick = (now: number) => {
        if (cancelled) return;
        const progress = Math.min(1, Math.max(0, (now - startTime) / duration));
        const eased =
          progress < 0.5
            ? 4 * progress * progress * progress
            : 1 - Math.pow(-2 * progress + 2, 3) / 2;
        window.scrollTo({
          top: startY + (targetY - startY) * eased,
          behavior: "auto",
        });
        if (progress >= 1) {
          finishAtTarget();
          return;
        }
        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
    },
    [classicView, prefersReducedMotion, isMobile]
  );

  const controlsValue = useMemo(
    () => ({
      soundEnabled: soundEnabledState,
      toggleSound,
      prefersReducedMotion,
      isMobile,
      classicView,
      setClassicView,
      toggleClassicView,
      scrollRef,
      screenFocused,
      setScreenFocused,
      terminalRequestId,
      requestOpenTerminal,
      jumpToStage,
    }),
    [
      soundEnabledState,
      toggleSound,
      prefersReducedMotion,
      isMobile,
      classicView,
      setClassicView,
      toggleClassicView,
      screenFocused,
      terminalRequestId,
      requestOpenTerminal,
      jumpToStage,
    ]
  );

  const combinedValue = useMemo(
    () => ({
      ...controlsValue,
      activeStage,
      singularityMode,
    }),
    [controlsValue, activeStage, singularityMode]
  );

  return (
    <ExperienceControlsContext.Provider value={controlsValue}>
      <ExperienceSingularityContext.Provider value={singularityMode}>
        <ExperienceContext.Provider value={combinedValue}>
          {children}
        </ExperienceContext.Provider>
      </ExperienceSingularityContext.Provider>
    </ExperienceControlsContext.Provider>
  );
};
