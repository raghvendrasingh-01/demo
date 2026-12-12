import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import { liveApps, projects, technologies } from "../../constants";
import { config } from "../../constants/config";
import type { ScrollMetrics } from "../../context/ExperienceContext";
import desktopWallpaper from "../../assets/desktop-wallpaper.jpg";
import type { TLiveAppLink } from "../../types";
import {
  playClickChime,
  playCommandBeep,
  playHoverTick,
} from "../../utils/sound";
import { showToast } from "../../utils/toast";
import Dock, { type DockItemData } from "../layout/Dock";

type WindowId =
  | "pulse"
  | "resume"
  | "speed"
  | "grade"
  | "study"
  | "tax"
  | "about"
  | "terminal"
  | "apps";

interface TerminalEntry {
  id: number;
  type: "cmd" | "out" | "accent";
  text: string;
}

export interface DesktopOSProps {
  onNavigate: (route: string) => void;
  onJumpStage: (stageId: string) => void;
  screenFocused: boolean;
  terminalRequestId?: number;
  onFocusScreen: (focused: boolean) => void;
  onToggleFocus: () => void;
  scrollRef?: MutableRefObject<ScrollMetrics>;
  spatialActive?: boolean;
}

const APP_PROJECT_MAP: Record<string, string> = {
  pulse: "pulse",
  resume: "resume-screener",
  speed: "speed",
  grade: "grade-flow",
  study: "study-planner",
  tax: "tax-calculator",
};

// 2x supersampled native resolution matching 6.32 x 3.48 local screen units at distanceFactor={2}
const OS_WIDTH = 1264;
const OS_HEIGHT = 696;
const WORKSPACE_HEIGHT = 648;
const WIN_W = 840;
const WIN_H = 486;

function formatClock(d: Date): string {
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"] as const;

function formatShortDate(d: Date): string {
  return `${WEEKDAYS[d.getDay()]} ${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]}`;
}

interface DesktopItemMeta {
  id: WindowId | "contact";
  label: string;
  accent: string;
}

const LEFT_COL_1: DesktopItemMeta[] = [
  { id: "pulse", label: "Pulse", accent: "#FF7A1A" },
  { id: "resume", label: "Resume AI", accent: "#00cea8" },
  { id: "speed", label: "SpeedType", accent: "#38bdf8" },
  { id: "grade", label: "GradeFlow", accent: "#f472b6" },
  { id: "study", label: "StudyPlan", accent: "#E8B86D" },
];

const LEFT_COL_2: DesktopItemMeta[] = [
  { id: "tax", label: "TaxCalc", accent: "#34d399" },
  { id: "about", label: "About.md", accent: "#E8B86D" },
  { id: "terminal", label: "Terminal.sh", accent: "#FF7A1A" },
  { id: "contact", label: "Contact.mail", accent: "#38bdf8" },
];

const DOCK_ITEMS: DesktopItemMeta[] = [
  { id: "apps", label: "Finder / Apps", accent: "#E8B86D" },
  { id: "terminal", label: "Terminal.sh", accent: "#FF7A1A" },
  { id: "speed", label: "SpeedType", accent: "#38bdf8" },
  { id: "resume", label: "Resume AI", accent: "#00cea8" },
  { id: "pulse", label: "Pulse", accent: "#FF7A1A" },
  { id: "contact", label: "Contact.mail", accent: "#f472b6" },
];

const ShortcutSvg = ({
  id,
  size = 32,
}: {
  id: WindowId | "contact";
  size?: number | string;
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (id) {
    case "pulse":
      return (
        <svg {...common}>
          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </svg>
      );
    case "resume":
      return (
        <svg {...common}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
          <path d="M9 15l2 2 4-4" />
        </svg>
      );
    case "speed":
      return (
        <svg {...common}>
          <rect x="2" y="6" width="20" height="12" rx="2" />
          <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8" />
        </svg>
      );
    case "grade":
      return (
        <svg {...common}>
          <path d="M3 17l6-6 4 4 8-8" />
          <path d="M14 7h7v7" />
        </svg>
      );
    case "study":
      return (
        <svg {...common}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case "tax":
      return (
        <svg {...common}>
          <rect x="4" y="2" width="16" height="20" rx="2" />
          <path d="M8 6h8M8 10h2M14 10h2M8 14h2M14 14h2M8 18h8" />
        </svg>
      );
    case "about":
      return (
        <svg {...common}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
          <path d="M8 13h8M8 17h5" />
        </svg>
      );
    case "terminal":
      return (
        <svg {...common}>
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </svg>
      );
    case "apps":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "contact":
      return (
        <svg {...common}>
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
      );
  }
};

const DesktopOS = React.memo(
  ({
    onNavigate,
    onJumpStage,
    screenFocused,
    terminalRequestId = 0,
    onFocusScreen,
    onToggleFocus,
    scrollRef,
    spatialActive = true,
  }: DesktopOSProps) => {
    const rootRef = useRef<HTMLDivElement>(null);
    const wallpaperRef = useRef<HTMLDivElement>(null);
    const [clock, setClock] = useState(() => formatClock(new Date()));
    const [shortDate, setShortDate] = useState(() => formatShortDate(new Date()));
    const [topBarVisible, setTopBarVisible] = useState(false);
    const [openWindows, setOpenWindows] = useState<WindowId[]>([]);
    const [activeWindow, setActiveWindow] = useState<WindowId | null>(null);
    const [contactUnread, setContactUnread] = useState(true);
    const [windowPos, setWindowPos] = useState<{ x: number; y: number }>({
      x: 388,
      y: 24,
    });
    const dragStateRef = useRef<{
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      scale: number;
    } | null>(null);

    const [input, setInput] = useState("");
    const [cwd, setCwd] = useState("/home/raghav/portfolio");
    const [history, setHistory] = useState<TerminalEntry[]>([
      {
        id: 1,
        type: "accent",
        text: "RAGHAV-OS v2.6 // INTERACTIVE WORKSPACE",
      },
      {
        id: 2,
        type: "out",
        text: "Type 'help', 'whoami', 'neofetch', or 'apps'",
      },
    ]);
    const inputRef = useRef<HTMLInputElement>(null);
    const scrollBoxRef = useRef<HTMLDivElement>(null);
    const nextEntryId = useRef(3);
    const bootTimeRef = useRef<number>(Date.now());
    const cwdRef = useRef("/home/raghav/portfolio");
    const cmdHistoryRef = useRef<string[]>([]);
    const historyCursorRef = useRef(-1);
    const draftInputRef = useRef("");
    const lastTerminalRequestRef = useRef(0);
    const contactFocusTimerRef = useRef<number | null>(null);
    const topBarHideTimerRef = useRef<number | null>(null);

    const showTopBar = useCallback(() => {
      if (topBarHideTimerRef.current !== null) {
        window.clearTimeout(topBarHideTimerRef.current);
        topBarHideTimerRef.current = null;
      }
      setTopBarVisible(true);
    }, []);

    const scheduleHideTopBar = useCallback(() => {
      if (topBarHideTimerRef.current !== null) {
        window.clearTimeout(topBarHideTimerRef.current);
      }
      topBarHideTimerRef.current = window.setTimeout(() => {
        topBarHideTimerRef.current = null;
        setTopBarVisible(false);
      }, 350);
    }, []);

    const focusTerminalInput = useCallback(() => {
      const inputEl = inputRef.current;
      if (!inputEl) return;
      inputEl.focus({ preventScroll: true });
    }, []);

    const focusContactAfterJump = useCallback(() => {
      if (contactFocusTimerRef.current !== null) {
        window.clearTimeout(contactFocusTimerRef.current);
      }
      let attempts = 0;
      const poll = () => {
        attempts += 1;
        const contactInput = document.querySelector<HTMLInputElement>(
          '#contact input[name="name"]'
        );
        if (contactInput) {
          const rect = contactInput.getBoundingClientRect();
          const inView = rect.top >= 0 && rect.bottom <= window.innerHeight;
          const stageInner = contactInput
            .closest<HTMLElement>('[data-spatial-wrapper="true"]')
            ?.querySelector<HTMLElement>('div[style*="preserve-3d"]');
          const interactive =
            !stageInner || getComputedStyle(stageInner).pointerEvents !== "none";
          if (inView && interactive) {
            contactInput.focus({ preventScroll: true });
            contactFocusTimerRef.current = null;
            return;
          }
        }
        if (attempts < 10) {
          contactFocusTimerRef.current = window.setTimeout(poll, 140);
        } else {
          contactFocusTimerRef.current = null;
        }
      };
      contactFocusTimerRef.current = window.setTimeout(poll, 550);
    }, []);

    useEffect(() => {
      return () => {
        if (contactFocusTimerRef.current !== null) {
          window.clearTimeout(contactFocusTimerRef.current);
        }
        if (topBarHideTimerRef.current !== null) {
          window.clearTimeout(topBarHideTimerRef.current);
        }
      };
    }, []);

    useEffect(() => {
      const id = window.setInterval(() => {
        const now = new Date();
        setClock(formatClock(now));
        setShortDate(formatShortDate(now));
      }, 15000);
      return () => window.clearInterval(id);
    }, []);

    useEffect(() => {
      const el = wallpaperRef.current;
      if (!el) return;
      if (!spatialActive || !scrollRef) {
        el.style.opacity = "1";
        return;
      }

      let rafId = 0;
      let lastOpacity = -1;

      const tick = () => {
        const nextOpacity = Math.max(0, 1 - scrollRef.current.heroProgress / 0.55);
        if (Math.abs(nextOpacity - lastOpacity) > 0.002) {
          lastOpacity = nextOpacity;
          el.style.opacity = nextOpacity.toFixed(3);
        }
        rafId = window.requestAnimationFrame(tick);
      };

      tick();
      return () => {
        window.cancelAnimationFrame(rafId);
      };
    }, [scrollRef, spatialActive]);

    useEffect(() => {
      if (activeWindow === "terminal" && scrollBoxRef.current) {
        scrollBoxRef.current.scrollTop = scrollBoxRef.current.scrollHeight;
      }
    }, [history, activeWindow]);

    useEffect(() => {
      if (terminalRequestId > lastTerminalRequestRef.current) {
        lastTerminalRequestRef.current = terminalRequestId;
        setOpenWindows((prev) =>
          prev.includes("terminal") ? prev : [...prev, "terminal"]
        );
        setActiveWindow("terminal");
      }
    }, [terminalRequestId]);

    useEffect(() => {
      if (!screenFocused) {
        if (document.activeElement === inputRef.current) {
          inputRef.current?.blur();
        }
        return;
      }
      if (activeWindow !== "terminal") return;
      const rafId = window.requestAnimationFrame(focusTerminalInput);
      const t1 = window.setTimeout(focusTerminalInput, 80);
      const t2 = window.setTimeout(focusTerminalInput, 260);
      const t3 = window.setTimeout(focusTerminalInput, 520);
      const t4 = window.setTimeout(focusTerminalInput, 780);
      return () => {
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        window.clearTimeout(t3);
        window.clearTimeout(t4);
      };
    }, [activeWindow, screenFocused, terminalRequestId, focusTerminalInput]);

    const allMetaMap = useMemo(() => {
      const map: Record<string, DesktopItemMeta> = {};
      [...LEFT_COL_1, ...LEFT_COL_2, ...DOCK_ITEMS].forEach((item) => {
        map[item.id] = item;
      });
      return map;
    }, []);

    const openItem = (id: WindowId | "contact") => {
      playClickChime();
      if (id === "contact") {
        onFocusScreen(false);
        onJumpStage("contact");
        focusContactAfterJump();
        return;
      }
      if (!screenFocused) {
        onFocusScreen(true);
      }
      setOpenWindows((prev) => (prev.includes(id) ? prev : [...prev, id]));
      setActiveWindow(id);
      if (id === "terminal") {
        window.requestAnimationFrame(focusTerminalInput);
      }
    };

    const closeWindow = (id: WindowId) => {
      playClickChime();
      setOpenWindows((prev) => {
        const next = prev.filter((w) => w !== id);
        if (activeWindow === id) {
          setActiveWindow(next.length > 0 ? next[next.length - 1] : null);
        }
        return next;
      });
    };

    const minimizeWindow = () => {
      playClickChime();
      setActiveWindow(null);
    };

    const toggleDockItem = (id: WindowId | "contact") => {
      if (id === "contact") {
        openItem("contact");
        return;
      }
      if (activeWindow === id) {
        minimizeWindow();
      } else {
        openItem(id);
      }
    };

    const handleWindowTitlePointerDown = (
      e: React.PointerEvent<HTMLDivElement>
    ) => {
      e.stopPropagation();
      const rect = rootRef.current?.getBoundingClientRect();
      const scale = rect && rect.width > 0 ? rect.width / OS_WIDTH : 1;

      dragStateRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origX: windowPos.x,
        origY: windowPos.y,
        scale,
      };

      const onMove = (ev: PointerEvent) => {
        if (!dragStateRef.current) return;
        const s = dragStateRef.current.scale || 1;
        const dx = (ev.clientX - dragStateRef.current.startX) / s;
        const dy = (ev.clientY - dragStateRef.current.startY) / s;
        const maxX = OS_WIDTH - WIN_W - 16;
        const maxY = WORKSPACE_HEIGHT - WIN_H - 12;
        setWindowPos({
          x: Math.max(16, Math.min(maxX, dragStateRef.current.origX + dx)),
          y: Math.max(12, Math.min(maxY, dragStateRef.current.origY + dy)),
        });
      };

      const onUp = () => {
        dragStateRef.current = null;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        if (activeWindow === "terminal") {
          window.requestAnimationFrame(focusTerminalInput);
        }
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    };

    const appendLines = (
      entries: Array<{ type: TerminalEntry["type"]; text: string }>
    ) => {
      setHistory((prev) => [
        ...prev.slice(-80),
        ...entries.map((entry) => ({
          id: nextEntryId.current++,
          ...entry,
        })),
      ]);
    };

    const virtualDirChildren = useMemo<
      Record<string, { dirs: string[]; files: string[] }>
    >(
      () => ({
        "/": { dirs: ["bin", "etc", "home"], files: [] },
        "/bin": { dirs: [], files: ["sh", "cat", "ls", "ping"] },
        "/etc": { dirs: [], files: ["raghav-os.conf"] },
        "/home": { dirs: ["raghav"], files: [] },
        "/home/raghav": { dirs: ["portfolio"], files: [] },
        "/home/raghav/portfolio": {
          dirs: ["projects"],
          files: ["about.md", "skills.txt", "resume.pdf", "contact.sh"],
        },
        "/home/raghav/portfolio/projects": {
          dirs: liveApps.map((a) => a.command),
          files: [],
        },
        ...Object.fromEntries(
          liveApps.map((a) => [
            `/home/raghav/portfolio/projects/${a.command}`,
            { dirs: [], files: ["README.md"] },
          ])
        ),
      }),
      []
    );

    const resolveVirtualPath = useCallback(
      (current: string, targetArg: string): string | null => {
        const cleanTarget = targetArg.trim();
        if (!cleanTarget || cleanTarget === "~") {
          return "/home/raghav/portfolio";
        }
        const baseParts = cleanTarget.startsWith("/")
          ? []
          : cleanTarget.startsWith("~/")
          ? ["home", "raghav", "portfolio"]
          : current.split("/").filter(Boolean);
        const segments = (
          cleanTarget.startsWith("~/") ? cleanTarget.slice(2) : cleanTarget
        )
          .split("/")
          .filter(Boolean);
        for (const seg of segments) {
          if (seg === ".") continue;
          if (seg === "..") {
            if (baseParts.length > 0) baseParts.pop();
          } else {
            baseParts.push(seg.toLowerCase());
          }
        }
        const resolved = "/" + baseParts.join("/");
        return resolved in virtualDirChildren ? resolved : null;
      },
      [virtualDirChildren]
    );

    const commandSuggestions = useMemo(
      () =>
        Array.from(
          new Set([
            "help",
            "apps",
            "about",
            "tech",
            "projects",
            "contact",
            "clear",
            "cls",
            "whoami",
            "neofetch",
            "skills",
            "cat skills.txt",
            "cat about.md",
            "cat resume.pdf",
            "cv",
            "download cv",
            "socials",
            "links",
            "github",
            "linkedin",
            "email",
            "copy email",
            "pwd",
            "ls",
            "ls -la",
            "cd",
            "date",
            "ping",
            "echo",
            "sudo hire raghav",
            "exit",
            "quit",
            ...liveApps.map((a) => `open ${a.command}`),
          ])
        ),
      []
    );

    const launchAppTarget = useCallback(
      (target: string) => {
        if (/^https?:\/\//i.test(target)) {
          window.open(target, "_blank", "noopener,noreferrer");
          return;
        }
        onNavigate(target);
      },
      [onNavigate]
    );

    const runCommand = (raw: string) => {
      const trimmed = raw.trim();
      const cmd = trimmed.toLowerCase();
      if (!cmd) return;

      cmdHistoryRef.current = [...cmdHistoryRef.current.slice(-49), trimmed];
      historyCursorRef.current = -1;
      draftInputRef.current = "";

      playCommandBeep();

      if (cmd === "clear" || cmd === "cls") {
        setHistory([
          {
            id: nextEntryId.current++,
            type: "accent",
            text: "Console cleared.",
          },
        ]);
        return;
      }

      if (cmd === "exit" || cmd === "quit") {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          { type: "accent", text: "Closing terminal session..." },
        ]);
        closeWindow("terminal");
        onFocusScreen(false);
        return;
      }

      if (cmd === "help") {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          {
            type: "accent",
            text: "Identity: whoami | neofetch | skills | cv | socials",
          },
          {
            type: "out",
            text: "Files: pwd | ls | ls -la | cd <dir> | cat about.md | cat skills.txt | cat resume.pdf",
          },
          {
            type: "out",
            text: "Nav: apps | open <app> | about | tech | projects | contact",
          },
          {
            type: "out",
            text: "Utils: github | linkedin | copy email | ping | date | echo <text> | sudo hire raghav | clear | exit",
          },
          {
            type: "accent",
            text: "Apps: pulse, resume, speed, grade, study, tax (Tab = autocomplete, ↑/↓ = history, Ctrl+L = clear)",
          },
        ]);
        return;
      }

      if (cmd === "whoami") {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          {
            type: "accent",
            text: "Raghvendra Singh — Full-Stack & AI Engineer",
          },
          { type: "out", text: "Institution: IIIT Bhubaneswar" },
          {
            type: "out",
            text: "Focus: 3D WebGL, React/TypeScript, FastAPI, AI Agents",
          },
          {
            type: "out",
            text: "Status: Open to Internships & Full-Stack/AI Roles",
          },
        ]);
        return;
      }

      if (cmd === "neofetch") {
        const uptimeSec = Math.max(
          0,
          Math.floor((Date.now() - bootTimeRef.current) / 1000)
        );
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          { type: "accent", text: "OS: RAGHAV-OS v2.6" },
          { type: "out", text: "USER: raghav@singularity" },
          { type: "out", text: "INSTITUTION: IIIT Bhubaneswar" },
          {
            type: "out",
            text: "STACK: React • TS • Three.js • FastAPI • Python",
          },
          { type: "out", text: "SHIPPED: 6 Live Interactive Apps" },
          {
            type: "out",
            text: "THEME: Solar Editorial // Obsidian + Amber",
          },
          { type: "accent", text: `UPTIME: ${uptimeSec}s` },
        ]);
        return;
      }

      if (cmd === "skills" || cmd === "cat skills.txt") {
        const categories = [
          "Frontend",
          "3D & Motion",
          "Backend & Data",
          "Tooling",
        ] as const;
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          ...categories.map((cat) => ({
            type: "out" as const,
            text: `${cat}: ${technologies
              .filter((t) => t.category === cat)
              .map((t) => t.name)
              .join(", ")}`,
          })),
        ]);
        return;
      }

      if (cmd === "cv" || cmd === "download cv" || cmd === "cat resume.pdf") {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          { type: "accent", text: "Opening Resume PDF..." },
        ]);
        playClickChime();
        window.open(config.html.resumeUrl, "_blank", "noopener,noreferrer");
        return;
      }

      if (cmd === "socials" || cmd === "links") {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          { type: "accent", text: "GitHub: github.com/raghvendrasingh-01" },
          {
            type: "out",
            text: "LinkedIn: linkedin.com/in/raghvendra-singh-480ab536b",
          },
          { type: "out", text: `Email: ${config.html.email}` },
        ]);
        return;
      }

      if (cmd === "github") {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          { type: "accent", text: "Opening GitHub profile..." },
        ]);
        playClickChime();
        window.open(
          "https://github.com/raghvendrasingh-01",
          "_blank",
          "noopener,noreferrer"
        );
        return;
      }

      if (cmd === "linkedin") {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          { type: "accent", text: "Opening LinkedIn profile..." },
        ]);
        playClickChime();
        window.open(
          "https://www.linkedin.com/in/raghvendra-singh-480ab536b",
          "_blank",
          "noopener,noreferrer"
        );
        return;
      }

      if (cmd === "email" || cmd === "copy email") {
        void navigator.clipboard?.writeText(config.html.email);
        showToast("Email copied to clipboard", "success");
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          {
            type: "accent",
            text: `Copied ${config.html.email} to clipboard.`,
          },
        ]);
        playClickChime();
        return;
      }

      if (cmd === "pwd") {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          { type: "out", text: cwdRef.current },
        ]);
        return;
      }

      if (cmd === "cd" || cmd.startsWith("cd ")) {
        const targetArg = trimmed.slice(2).trim();
        const resolved = resolveVirtualPath(cwdRef.current, targetArg);
        if (resolved) {
          cwdRef.current = resolved;
          setCwd(resolved);
          appendLines([
            { type: "cmd", text: `> ${trimmed}` },
            { type: "out", text: resolved },
          ]);
        } else {
          const curEntry = virtualDirChildren[cwdRef.current];
          const isKnownFile = Boolean(
            curEntry?.files.includes(targetArg.toLowerCase())
          );
          const msg = isKnownFile
            ? `cd: ${targetArg}: Not a directory`
            : `cd: ${targetArg}: No such file or directory`;
          appendLines([
            { type: "cmd", text: `> ${trimmed}` },
            { type: "out", text: msg },
          ]);
        }
        return;
      }

      if (cmd === "ls" || cmd === "ls -la") {
        const cur = cwdRef.current;
        const node = virtualDirChildren[cur];
        const listingParts = [
          ...(node?.dirs.map((d) => `${d}/`) ?? []),
          ...(node?.files ?? []),
        ];
        const dirListing =
          listingParts.length > 0 ? listingParts.join("  ") : "(empty)";
        const entries: Array<{ type: TerminalEntry["type"]; text: string }> = [
          { type: "cmd", text: `> ${trimmed}` },
          { type: "accent", text: dirListing },
        ];
        if (
          cur === "/home/raghav/portfolio" ||
          cur === "/home/raghav/portfolio/projects"
        ) {
          entries.push({
            type: "out",
            text: `apps: ${liveApps.map((a) => `${a.command} (${a.route})`).join(" • ")}`,
          });
        }
        appendLines(entries);
        return;
      }

      if (cmd === "cat about.md") {
        const aboutLines = config.sections.about.content
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean);
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          ...aboutLines.map((text) => ({ type: "out" as const, text })),
        ]);
        return;
      }

      if (cmd === "date") {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          { type: "out", text: new Date().toLocaleString() },
        ]);
        return;
      }

      if (cmd === "ping") {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          { type: "accent", text: "PONG // 0.4ms — Singularity Core online" },
        ]);
        return;
      }

      if (cmd === "echo" || cmd.startsWith("echo ")) {
        const echoed = trimmed.slice(4).trim();
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          { type: "out", text: echoed },
        ]);
        return;
      }

      if (cmd === "sudo" || cmd.startsWith("sudo ")) {
        void navigator.clipboard?.writeText(config.html.email);
        showToast("Email copied to clipboard", "success");
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          {
            type: "accent",
            text: "[sudo] privilege granted — opening priority contact channel...",
          },
          {
            type: "out",
            text: `Copied ${config.html.email} to clipboard.`,
          },
        ]);
        playClickChime();
        onFocusScreen(false);
        onJumpStage("contact");
        focusContactAfterJump();
        return;
      }

      if (cmd === "apps") {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          {
            type: "accent",
            text: liveApps.map((a) => `${a.command} (${a.route})`).join(" • "),
          },
        ]);
        return;
      }

      if (cmd === "about" || cmd === "overview") {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          { type: "accent", text: "Warping to Stage 01 // Overview..." },
        ]);
        onFocusScreen(false);
        onJumpStage("about");
        return;
      }

      if (cmd === "tech" || cmd === "stack") {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          {
            type: "accent",
            text: "Warping to Stage 02 // Tech Constellation...",
          },
        ]);
        onFocusScreen(false);
        onJumpStage("tech");
        return;
      }

      if (cmd === "projects" || cmd === "arcade") {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          { type: "accent", text: "Warping to Stage 03 // Live App Arcade..." },
        ]);
        onFocusScreen(false);
        onJumpStage("projects");
        return;
      }

      if (cmd === "contact" || cmd === "earth") {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          { type: "accent", text: "Warping to Stage 04 // Orbital Beacon..." },
        ]);
        onFocusScreen(false);
        onJumpStage("contact");
        focusContactAfterJump();
        return;
      }

      const appToken = cmd.startsWith("open ") ? cmd.slice(5).trim() : cmd;
      const matchedApp = liveApps.find(
        (a) =>
          a.command === appToken ||
          a.id === appToken ||
          a.route === `/${appToken}` ||
          a.title.toLowerCase().includes(appToken)
      );

      if (matchedApp) {
        appendLines([
          { type: "cmd", text: `> ${trimmed}` },
          { type: "accent", text: `Launching ${matchedApp.title}...` },
        ]);
        playClickChime();
        const target = matchedApp.liveUrl || matchedApp.route;
        if (/^https?:\/\//i.test(target)) {
          window.open(target, "_blank", "noopener,noreferrer");
        } else {
          setTimeout(() => launchAppTarget(target), 180);
        }
        return;
      }

      appendLines([
        { type: "cmd", text: `> ${trimmed}` },
        {
          type: "out",
          text: `Unknown command '${cmd}'. Try 'help' or 'apps'.`,
        },
      ]);
    };

    const handleTerminalKeyDown = (
      e: React.KeyboardEvent<HTMLInputElement>
    ) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") {
        e.preventDefault();
        runCommand("clear");
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        const cmds = cmdHistoryRef.current;
        if (cmds.length === 0) return;
        if (historyCursorRef.current === -1) {
          draftInputRef.current = input;
          historyCursorRef.current = cmds.length - 1;
        } else {
          historyCursorRef.current = Math.max(0, historyCursorRef.current - 1);
        }
        setInput(cmds[historyCursorRef.current]);
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        const cmds = cmdHistoryRef.current;
        if (historyCursorRef.current === -1) return;
        if (historyCursorRef.current < cmds.length - 1) {
          historyCursorRef.current += 1;
          setInput(cmds[historyCursorRef.current]);
        } else {
          historyCursorRef.current = -1;
          setInput(draftInputRef.current);
        }
        return;
      }

      if (e.key === "Tab") {
        e.preventDefault();
        const trimmedStart = input.trimStart();
        const typed = trimmedStart.toLowerCase();
        if (!typed) {
          appendLines([
            { type: "cmd", text: ">" },
            {
              type: "out",
              text: "whoami  neofetch  skills  cv  socials  apps  open <app>  cd <dir>  help",
            },
          ]);
          playCommandBeep();
          return;
        }
        if (typed.startsWith("cd ")) {
          const rawArg = trimmedStart.slice(3);
          const lastSlash = rawArg.lastIndexOf("/");
          const dirPrefix = lastSlash >= 0 ? rawArg.slice(0, lastSlash + 1) : "";
          const partial = (
            lastSlash >= 0 ? rawArg.slice(lastSlash + 1) : rawArg
          ).toLowerCase();
          const targetBase = dirPrefix
            ? resolveVirtualPath(cwdRef.current, dirPrefix)
            : cwdRef.current;
          if (!targetBase) return;
          const dirs = virtualDirChildren[targetBase]?.dirs ?? [];
          const dirMatches = dirs.filter((d) => d.startsWith(partial));
          if (dirMatches.length === 1) {
            setInput(`cd ${dirPrefix}${dirMatches[0]}`);
            playHoverTick();
          } else if (dirMatches.length > 1) {
            let prefix = dirMatches[0];
            for (let i = 1; i < dirMatches.length; i++) {
              while (!dirMatches[i].startsWith(prefix) && prefix.length > 0) {
                prefix = prefix.slice(0, -1);
              }
            }
            if (prefix.length > partial.length) {
              setInput(`cd ${dirPrefix}${prefix}`);
            }
            appendLines([
              { type: "cmd", text: `> ${input}` },
              {
                type: "out",
                text: dirMatches.map((d) => `${d}/`).join("  "),
              },
            ]);
            playCommandBeep();
          }
          return;
        }
        const matches = commandSuggestions.filter((c) => c.startsWith(typed));
        if (matches.length === 1) {
          const completed =
            matches[0] === "echo" || matches[0] === "cd"
              ? `${matches[0]} `
              : matches[0];
          setInput(completed);
          playHoverTick();
        } else if (matches.length > 1) {
          let prefix = matches[0];
          for (let i = 1; i < matches.length; i++) {
            while (!matches[i].startsWith(prefix) && prefix.length > 0) {
              prefix = prefix.slice(0, -1);
            }
          }
          if (prefix.length > typed.length) {
            setInput(prefix);
          }
          appendLines([
            { type: "cmd", text: `> ${input}` },
            { type: "out", text: matches.join("  ") },
          ]);
          playCommandBeep();
        }
      }
    };

    const activeApp: TLiveAppLink | undefined = activeWindow
      ? liveApps.find((a) => a.id === activeWindow)
      : undefined;
    const activeProject = activeApp
      ? projects.find((p) => p.id === APP_PROJECT_MAP[activeApp.id])
      : undefined;

    const activeWindowMeta = activeWindow
      ? allMetaMap[activeWindow]
      : undefined;

    const renderDesktopShortcut = (item: DesktopItemMeta) => {
      const isActive = activeWindow === item.id;
      return (
        <button
          key={item.id}
          type="button"
          onMouseEnter={() => playHoverTick()}
          onClick={(e) => {
            e.stopPropagation();
            openItem(item.id);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            openItem(item.id);
          }}
          className={`group flex w-[144px] flex-col items-center gap-2 rounded-xl px-0.5 py-2 text-center transition ${
            isActive ? "bg-white/15" : "hover:bg-white/10"
          }`}
        >
          <div
            className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 text-white transition-transform duration-150 group-hover:scale-105"
            style={{
              background: `linear-gradient(145deg, ${item.accent}44, #141210)`,
              color: "#F5F0E6",
            }}
          >
            <ShortcutSvg id={item.id} size={32} />
          </div>
          <span className="max-w-full truncate rounded bg-[#09090B]/80 px-1 py-0.5 text-[18px] font-medium leading-tight text-[#F5F0E6] [text-shadow:0_2px_6px_rgba(0,0,0,0.9)]">
            {item.label}
          </span>
        </button>
      );
    };

    const dockTileIcon = (id: WindowId | "contact", accent: string) => (
      <span
        className="flex h-full w-full items-center justify-center"
        style={{
          background: `linear-gradient(145deg, ${accent}48, rgba(20, 18, 16, 0.72))`,
          color: "#F5F0E6",
        }}
      >
        <ShortcutSvg id={id} size="1em" />
      </span>
    );

    const dockItems: DockItemData[] = [
      {
        icon: dockTileIcon("apps", "#E8B86D"),
        label: "Finder / Apps",
        active: openWindows.includes("apps"),
        onClick: () => toggleDockItem("apps"),
        menu: [
          {
            label: activeWindow === "apps" ? "Minimize Apps" : "Open Apps Drawer",
            onClick: () => toggleDockItem("apps"),
          },
          { separator: true },
          {
            label: "Quick Launch",
            items: liveApps.map((app) => ({
              label: app.title,
              shortcut: app.badge,
              onClick: () => {
                playClickChime();
                launchAppTarget(app.liveUrl || app.route);
              },
            })),
          },
          { separator: true },
          {
            label: "Zoom Desk View",
            checked: screenFocused,
            shortcut: "F",
            onClick: () => {
              playClickChime();
              onToggleFocus();
            },
          },
        ],
      },
      {
        icon: dockTileIcon("terminal", "#FF7A1A"),
        label: "Terminal.sh",
        active: openWindows.includes("terminal"),
        onClick: () => toggleDockItem("terminal"),
        menu: [
          {
            label:
              activeWindow === "terminal"
                ? "Minimize Terminal"
                : "Open Terminal",
            shortcut: "`",
            onClick: () => toggleDockItem("terminal"),
          },
          {
            label: "List Apps",
            onClick: () => {
              openItem("terminal");
              runCommand("apps");
            },
          },
          {
            label: "Clear Console",
            onClick: () => {
              openItem("terminal");
              runCommand("clear");
            },
          },
          { separator: true },
          {
            label: "Close Window",
            disabled: !openWindows.includes("terminal"),
            onClick: () => closeWindow("terminal"),
          },
        ],
      },
      { separator: true },
      ...(
        [
          { id: "speed", label: "SpeedType", accent: "#38bdf8" },
          { id: "resume", label: "Resume AI", accent: "#00cea8" },
          { id: "pulse", label: "Pulse", accent: "#FF7A1A" },
        ] as const
      ).map((item) => {
        const app = liveApps.find((a) => a.id === item.id);
        return {
          icon: dockTileIcon(item.id, item.accent),
          label: item.label,
          active: openWindows.includes(item.id),
          onClick: () => toggleDockItem(item.id),
          menu: [
            {
              label:
                activeWindow === item.id
                  ? "Minimize Preview"
                  : "Preview Window",
              onClick: () => toggleDockItem(item.id),
            },
            ...(app
              ? [
                  {
                    label: "Launch Fullscreen",
                    onClick: () => {
                      playClickChime();
                      launchAppTarget(app.liveUrl || app.route);
                    },
                  },
                ]
              : []),
            { separator: true as const },
            {
              label: "Close Window",
              disabled: !openWindows.includes(item.id),
              onClick: () => closeWindow(item.id),
            },
          ],
        };
      }),
      { separator: true },
      {
        icon: dockTileIcon("about", "#E8B86D"),
        label: "About.md",
        active: openWindows.includes("about"),
        onClick: () => toggleDockItem("about"),
        menu: [
          {
            label:
              activeWindow === "about" ? "Minimize About.md" : "Open About.md",
            onClick: () => toggleDockItem("about"),
          },
          {
            label: "Jump to Overview",
            shortcut: "1",
            onClick: () => {
              playClickChime();
              onFocusScreen(false);
              onJumpStage("about");
            },
          },
          { separator: true },
          {
            label: "Close Window",
            disabled: !openWindows.includes("about"),
            onClick: () => closeWindow("about"),
          },
        ],
      },
      {
        icon: dockTileIcon("contact", "#38bdf8"),
        label: "Contact.mail",
        badge: contactUnread ? 1 : false,
        onClick: () => {
          setContactUnread(false);
          toggleDockItem("contact");
        },
        menu: [
          {
            label: "Open Contact Beacon",
            shortcut: "4",
            onClick: () => {
              setContactUnread(false);
              openItem("contact");
            },
          },
          {
            label: "Copy Email",
            onClick: () => {
              playClickChime();
              void navigator.clipboard?.writeText(config.html.email);
              showToast("Email copied to clipboard", "success");
            },
          },
        ],
      },
    ];

    return (
      <div
        ref={rootRef}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          width: OS_WIDTH,
          height: OS_HEIGHT,
          backgroundColor: "#09090B",
          WebkitFontSmoothing: "antialiased",
          MozOsxFontSmoothing: "grayscale",
        }}
        className="relative flex select-none flex-col overflow-hidden rounded-none text-[#F5F0E6]"
      >
        <div
          ref={wallpaperRef}
          aria-hidden="true"
          style={{
            backgroundImage: `linear-gradient(rgba(9, 9, 11, 0.28), rgba(9, 9, 11, 0.36)), url(${desktopWallpaper})`,
            backgroundSize: "cover",
            backgroundPosition: "center 24%",
            backgroundRepeat: "no-repeat",
          }}
          className="pointer-events-none absolute inset-0"
        />

        <div
          onMouseEnter={showTopBar}
          onMouseLeave={scheduleHideTopBar}
          className={`absolute inset-x-0 top-0 z-30 h-3 ${
            topBarVisible ? "pointer-events-none" : "pointer-events-auto"
          }`}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 top-1.5 z-20 h-1 w-12 -translate-x-1/2 rounded-full bg-[#E8B86D]/35 transition-opacity duration-300 ${
            topBarVisible ? "opacity-0" : "opacity-100"
          }`}
        />
        <div
          onMouseEnter={showTopBar}
          onMouseLeave={scheduleHideTopBar}
          className={`absolute inset-x-0 top-0 z-30 grid h-12 grid-cols-3 items-center border-b border-[#E8B86D]/15 bg-[#0B0A0A]/85 px-5 backdrop-blur-md transition-all duration-300 ease-out ${
            topBarVisible
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none -translate-y-full opacity-0"
          }`}
        >
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF7A1A] shadow-[0_0_8px_rgba(255,122,26,0.85)]" />
            <span className="font-mono text-[17px] font-bold tracking-[0.14em] text-[#F5F0E6]">
              RAGHAV-OS
            </span>
            <span className="h-4 w-[1px] bg-[#E8B86D]/20" />
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-0.5 font-mono text-[14px] text-[#B8B0A4]">
              {activeWindowMeta ? activeWindowMeta.label : "Desktop"}
            </span>
          </div>

          <div className="flex items-center justify-center">
            <div className="flex items-center gap-2.5 rounded-full border border-[#E8B86D]/15 bg-[#141210]/80 px-4 py-1 font-mono text-[15px]">
              <span className="text-[#B8B0A4]">{shortDate}</span>
              <span className="h-1.5 w-1.5 rounded-full bg-[#FF7A1A]" />
              <span className="font-semibold tracking-wider text-[#F5F0E6]">
                {clock}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-4">
            <div className="flex items-center gap-3 text-[#B8B0A4]">
              <svg
                width={17}
                height={17}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12.55a11 11 0 0 1 14.08 0" />
                <path d="M1.42 9a16 16 0 0 1 21.16 0" />
                <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
                <circle cx="12" cy="20" r="1" fill="currentColor" />
              </svg>
              <svg
                width={17}
                height={17}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
              <span className="flex items-center gap-1.5">
                <svg
                  width={17}
                  height={17}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="2" y="7" width="16" height="10" rx="2" />
                  <path d="M22 11v2" />
                  <rect x="4.5" y="9.5" width="11" height="5" rx="1" fill="currentColor" stroke="none" />
                </svg>
                <span className="font-mono text-[14px] text-[#B8B0A4]">100%</span>
              </span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playClickChime();
                onToggleFocus();
              }}
              className="flex items-center gap-2 rounded-full border border-[#E8B86D]/25 bg-[#181614]/90 px-4 py-1 font-mono text-[14px] font-semibold tracking-wider text-[#F5F0E6] transition hover:border-[#FF7A1A] hover:bg-[#FF7A1A]/15 hover:text-[#FF7A1A]"
            >
              {screenFocused ? (
                <svg
                  width={14}
                  height={14}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 14h6v6" />
                  <path d="M20 10h-6V4" />
                  <path d="M14 10l7-7" />
                  <path d="M3 21l7-7" />
                </svg>
              ) : (
                <svg
                  width={14}
                  height={14}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M15 3h6v6" />
                  <path d="M9 21H3v-6" />
                  <path d="M21 3l-7 7" />
                  <path d="M3 21l7-7" />
                </svg>
              )}
              <span>{screenFocused ? "EXIT ZOOM" : "ZOOM IN"}</span>
            </button>
          </div>
        </div>

        <div className="relative z-10 h-full flex-1 overflow-hidden">
          <div className="absolute left-5 top-0 flex items-start gap-2 pt-[74px]">
            <div className="flex flex-col gap-1.5">
              {LEFT_COL_1.map(renderDesktopShortcut)}
            </div>
            <div className="flex flex-col gap-1.5">
              {LEFT_COL_2.map(renderDesktopShortcut)}
            </div>
          </div>

          {/* Movable / Closable / Minimizable Focused Window */}
          {activeWindow && (
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: WIN_W,
                height: WIN_H,
                transform: `translate3d(${windowPos.x}px, ${windowPos.y}px, 0)`,
              }}
              className="absolute left-0 top-0 z-20 flex flex-col overflow-hidden rounded-xl border-2 border-[#E8B86D]/25 bg-[#121110] shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
            >
              {/* Draggable Window Title Bar */}
              <div
                onPointerDown={handleWindowTitlePointerDown}
                className="flex h-14 shrink-0 cursor-grab items-center justify-between border-b-2 border-[#E8B86D]/20 bg-[#141210] px-5 active:cursor-grabbing"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: activeWindowMeta?.accent || "#FF7A1A",
                    }}
                  />
                  <span className="truncate font-mono text-[20px] font-bold text-[#F5F0E6]">
                    {activeApp ? activeApp.title : activeWindowMeta?.label}
                  </span>
                </div>

                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="flex items-center gap-3"
                >
                  {activeApp && (
                    <button
                      type="button"
                      onClick={() => {
                        playClickChime();
                        launchAppTarget(activeApp.liveUrl || activeApp.route);
                      }}
                      className="rounded-md border border-[#E8B86D]/40 bg-[#1A1816] px-3 py-1 font-mono text-[17px] font-semibold text-[#E8B86D] transition hover:border-[#FF7A1A] hover:bg-[#FF7A1A] hover:text-[#09090B]"
                    >
                      Open Fullscreen
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Minimize window"
                    onClick={minimizeWindow}
                    className="flex h-8 w-10 items-center justify-center rounded-md border border-[#E8B86D]/20 bg-[#1A1816] font-mono text-[20px] text-[#F5F0E6] hover:border-[#FF7A1A]"
                  >
                    _
                  </button>
                  <button
                    type="button"
                    aria-label="Close window"
                    onClick={() => closeWindow(activeWindow)}
                    className="flex h-8 w-10 items-center justify-center rounded-md border border-rose-400/40 bg-[#401525] font-mono text-[20px] text-rose-200 hover:bg-[#611f37]"
                  >
                    ×
                  </button>
                </div>
              </div>

              {/* Window Body */}
              {activeApp && activeProject ? (
                <div className="flex flex-1 flex-col justify-between bg-[#121110] p-6">
                  <div>
                    <div className="flex items-center justify-between gap-4">
                      <span
                        className="shrink-0 rounded-full px-4 py-1 font-mono text-[17px] font-bold uppercase"
                        style={{
                          backgroundColor: `${activeApp.accent}25`,
                          color: activeApp.accent,
                        }}
                      >
                        {activeProject.category} • {activeApp.badge}
                      </span>
                      <span className="min-w-0 truncate font-mono text-[18px] text-[#A8A29E]">
                        {activeApp.liveUrl.replace(/^https?:\/\//i, "")}
                      </span>
                    </div>

                    <p className="mt-4 line-clamp-3 text-[22px] leading-relaxed text-[#D6CFC2]">
                      {activeProject.description}
                    </p>

                    <div className="mt-5 flex flex-wrap gap-3">
                      {activeProject.tags.map((tag) => (
                        <span
                          key={tag.name}
                          className="rounded-md border border-[#E8B86D]/20 bg-[#141210] px-4 py-1 font-mono text-[18px] text-[#E8B86D]"
                        >
                          #{tag.name}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t-2 border-[#E8B86D]/20 pt-4">
                    <span className="font-mono text-[18px] text-[#A8A29E]">
                      External live project link
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playClickChime();
                        launchAppTarget(activeApp.liveUrl || activeApp.route);
                      }}
                      className="rounded-xl bg-[#FF7A1A] px-7 py-2 text-[22px] font-bold text-[#09090B] transition hover:bg-[#ff8f3d]"
                    >
                      Launch App →
                    </button>
                  </div>
                </div>
              ) : activeWindow === "apps" ? (
                <div className="flex flex-1 flex-col justify-between bg-[#121110] p-6">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[19px] font-bold uppercase tracking-wider text-[#E8B86D]">
                      Installed Live Apps (6)
                    </span>
                    <span className="font-mono text-[18px] text-[#A8A29E]">
                      Click to preview or launch
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {liveApps.map((app) => (
                      <button
                        key={app.id}
                        type="button"
                        onMouseEnter={() => playHoverTick()}
                        onClick={() => openItem(app.id as WindowId)}
                        className="flex items-center gap-4 rounded-xl border border-[#E8B86D]/20 bg-[#141210] px-5 py-4 text-left transition hover:border-[#FF7A1A]"
                      >
                        <div
                          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-[#F5F0E6]"
                          style={{
                            background: `linear-gradient(135deg, ${app.accent}50, #1A1816)`,
                          }}
                        >
                          <ShortcutSvg id={app.id as WindowId} size={28} />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-[21px] font-semibold text-[#F5F0E6]">
                            {app.title}
                          </div>
                          <div className="truncate font-mono text-[17px] text-[#A8A29E]">
                            {app.route} • {app.badge}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : activeWindow === "about" ? (
                <div className="flex flex-1 flex-col justify-between bg-[#121110] p-6">
                  <div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="font-mono text-[20px] font-bold text-[#E8B86D]">
                        # {config.hero.name}
                      </span>
                      <span className="rounded-md border border-[#E8B86D]/25 bg-[#1A1816] px-3 py-1 font-mono text-[17px] text-[#FF7A1A]">
                        {config.hero.p[0]}
                      </span>
                    </div>
                    <p className="mt-3 text-[21px] leading-relaxed text-[#D6CFC2]">
                      CS student grounded in DSA &amp; Java, building Full-Stack
                      3D web experiences and orchestrating Agentic AI workflows
                      across ChatGPT, Gemini, Perplexity, VEO, AssemblyAI,
                      ElevenLabs, and Supabase.
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    {[
                      { k: "Live Apps", v: "6 Embedded", c: "#FF7A1A" },
                      { k: "Tech Stack", v: "13 Nodes", c: "#E8B86D" },
                      { k: "Focus", v: "Agentic AI", c: "#F5F0E6" },
                    ].map((stat) => (
                      <div
                        key={stat.k}
                        className="rounded-xl border border-[#E8B86D]/20 bg-[#141210] px-4 py-3"
                      >
                        <div className="font-mono text-[16px] uppercase text-[#A8A29E]">
                          {stat.k}
                        </div>
                        <div
                          className="text-[21px] font-bold"
                          style={{ color: stat.c }}
                        >
                          {stat.v}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between border-t-2 border-[#E8B86D]/20 pt-4">
                    <button
                      type="button"
                      onClick={() => openItem("apps")}
                      className="rounded-lg border border-[#E8B86D]/25 bg-[#1A1816] px-5 py-2 font-mono text-[18px] font-semibold text-[#F5F0E6] transition hover:border-[#FF7A1A]"
                    >
                      Browse All Apps
                    </button>
                    <button
                      type="button"
                      onClick={() => openItem("terminal")}
                      className="rounded-lg border border-[#FF7A1A]/50 bg-[#FF7A1A] px-5 py-2 font-mono text-[18px] font-semibold text-[#09090B] transition hover:bg-[#ff8f3d]"
                    >
                      Open Terminal.sh →
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => inputRef.current?.focus()}
                  className="flex min-h-0 flex-1 flex-col justify-between bg-[#0E0D0C] p-5"
                >
                  <div
                    ref={scrollBoxRef}
                    className="min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-[#E8B86D]/20 bg-[#09090B] p-4 font-mono text-[20px] leading-relaxed"
                  >
                    {history.map((item) => (
                      <div
                        key={item.id}
                        className={
                          item.type === "cmd"
                            ? "text-[#F5F0E6]"
                            : item.type === "accent"
                            ? "text-[#E8B86D]"
                            : "text-[#A8A29E]"
                        }
                      >
                        {item.text}
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      runCommand(input);
                      setInput("");
                    }}
                    className="mt-4 flex items-center gap-4 rounded-lg border border-[#E8B86D]/25 bg-[#141210] px-5 py-2 font-mono text-[20px]"
                  >
                    <span className="shrink-0 text-[#FF7A1A]">
                      raghav@pc:
                      {cwd === "/home/raghav/portfolio"
                        ? "~"
                        : cwd.startsWith("/home/raghav/portfolio/")
                        ? `~/${cwd.slice("/home/raghav/portfolio/".length)}`
                        : cwd}
                      $
                    </span>
                    <input
                      ref={inputRef}
                      type="text"
                      autoFocus
                      value={input}
                      onChange={(e) => {
                        historyCursorRef.current = -1;
                        setInput(e.target.value);
                      }}
                      onKeyDown={handleTerminalKeyDown}
                      placeholder="whoami | neofetch | apps | help"
                      aria-label="3D Desktop Terminal Command"
                      className="w-full bg-transparent text-[#F5F0E6] placeholder-[#A8A29E]/50 outline-none"
                    />
                  </form>
                </div>
              )}
            </div>
          )}

          {/* Interactive React Bits Dock (Magnification, Bounce & Context Menu) */}
          <Dock
            items={dockItems}
            position="bottom"
            theme="dark"
            baseItemSize={54}
            magnification={76}
            distance={180}
            panelHeight={74}
            gap={10}
            roundness={0.55}
            bounce
            showLabels
            showIndicators
            showBadges
            badgeColor="#FF7A1A"
            accentColor="#FF7A1A"
            className="desktop-os-dock"
            style={{
              zIndex: 30,
              bottom: 16,
              ["--dock-panel" as string]: "rgba(18, 17, 16, 0.88)",
              ["--dock-panel-edge" as string]: "rgba(232, 184, 109, 0.28)",
              ["--dock-panel-highlight" as string]: "rgba(245, 240, 230, 0.1)",
              ["--dock-tile" as string]:
                "linear-gradient(180deg, #1E1B18 0%, #141210 100%)",
              ["--dock-tile-edge" as string]: "rgba(232, 184, 109, 0.25)",
              ["--dock-label" as string]: "#121110",
              ["--dock-label-ink" as string]: "#F5F0E6",
              ["--dock-dot" as string]: "#FF7A1A",
              ["--dock-separator" as string]: "rgba(232, 184, 109, 0.24)",
            }}
          />
        </div>
      </div>
    );
  }
);

DesktopOS.displayName = "DesktopOS";

export default DesktopOS;
