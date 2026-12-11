import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";

import { ARENA_CONFIG, liveApps } from "../../constants";
import { config } from "../../constants/config";
import {
  PORTFOLIO_STAGES,
  useExperienceControls,
} from "../../context/ExperienceContext";
import { playClickChime, playHoverTick } from "../../utils/sound";
import { showToast } from "../../utils/toast";

type CommandGroup =
  | "Navigate Sections"
  | "Launch Live Apps"
  | "Recruiter & Quick Actions"
  | "System Controls";

interface CommandItem {
  id: string;
  group: CommandGroup;
  title: string;
  subtitle?: string;
  badge?: string;
  shortcut?: string;
  keywords: string;
  keepOpenOnRun?: boolean;
  onExecute: () => void;
}

const SECTION_SHORTCUTS: Record<string, string> = {
  hero: "H / 0",
  about: "A / 1",
  tech: "T / 2",
  projects: "P / 3",
  arena: "R / 4",
  contact: "C / 5",
};

const GROUP_ORDER: CommandGroup[] = [
  "Navigate Sections",
  "Launch Live Apps",
  "Recruiter & Quick Actions",
  "System Controls",
];

function matchesCommand(item: CommandItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = `${item.title} ${item.group} ${item.subtitle ?? ""} ${
    item.badge ?? ""
  } ${item.keywords}`.toLowerCase();
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.every((token) => haystack.includes(token))) return true;

  let qi = 0;
  for (let i = 0; i < haystack.length && qi < q.length; i++) {
    if (haystack[i] === q[qi]) qi++;
  }
  return qi === q.length;
}

const CommandPalette = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    soundEnabled,
    toggleSound,
    classicView,
    prefersReducedMotion,
    toggleClassicView,
    jumpToStage,
  } = useExperienceControls();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const copyTimerRef = useRef<number | null>(null);
  const keyNavRef = useRef(false);

  const clearCopyTimer = useCallback(() => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }, []);

  const closePalette = useCallback(() => {
    clearCopyTimer();
    setOpen(false);
    setCopiedEmail(false);
  }, [clearCopyTimer]);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (next) {
            playClickChime();
            setQuery("");
            setActiveIndex(0);
            setCopiedEmail(false);
          }
          return next;
        });
      }
    };

    const onCustomToggle = () => {
      setOpen((prev) => {
        const next = !prev;
        if (next) {
          playClickChime();
          setQuery("");
          setActiveIndex(0);
          setCopiedEmail(false);
        }
        return next;
      });
    };

    window.addEventListener("keydown", onGlobalKeyDown);
    window.addEventListener("raghav:toggle-command-palette", onCustomToggle);
    return () => {
      window.removeEventListener("keydown", onGlobalKeyDown);
      window.removeEventListener(
        "raghav:toggle-command-palette",
        onCustomToggle
      );
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        playClickChime();
        closePalette();
      }
    };
    window.addEventListener("keydown", onEscape, true);
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onEscape, true);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, closePalette]);

  useEffect(() => clearCopyTimer, [clearCopyTimer]);

  const navigateSection = useCallback(
    (stageId: string) => {
      if (location.pathname !== "/") {
        navigate("/");
        window.setTimeout(() => jumpToStage(stageId), 120);
      } else {
        jumpToStage(stageId);
      }
    },
    [location.pathname, navigate, jumpToStage]
  );

  const triggerHeroAction = useCallback(
    (action: "focus" | "terminal") => {
      if (location.pathname !== "/") {
        navigate("/");
        window.setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent("raghav:hero-action", { detail: { action } })
          );
        }, 160);
      } else {
        window.dispatchEvent(
          new CustomEvent("raghav:hero-action", { detail: { action } })
        );
      }
    },
    [location.pathname, navigate]
  );

  const commands = useMemo<CommandItem[]>(() => {
    const sectionItems: CommandItem[] = PORTFOLIO_STAGES.map((stage) => ({
      id: `section-${stage.id}`,
      group: "Navigate Sections",
      title: stage.label,
      subtitle: `Stage ${stage.code}`,
      shortcut: SECTION_SHORTCUTS[stage.id],
      keywords: `section stage ${stage.id} ${stage.code} ${stage.label}`,
      onExecute: () => navigateSection(stage.id),
    }));

    const appItems: CommandItem[] = liveApps.map((app) => ({
      id: `app-${app.id}`,
      group: "Launch Live Apps",
      title: app.title,
      subtitle: app.liveUrl,
      badge: app.badge,
      keywords: `app launch ${app.id} ${app.command} ${app.subtitle} ${app.route} ${app.liveUrl}`,
      onExecute: () => {
        if (/^https?:\/\//i.test(app.liveUrl)) {
          window.open(app.liveUrl, "_blank", "noopener,noreferrer");
        } else {
          navigate(app.route);
        }
      },
    }));

    const quickActions: CommandItem[] = [
      {
        id: "action-copy-email",
        group: "Recruiter & Quick Actions",
        title: "Copy Email Address",
        subtitle: config.html.email,
        badge: copiedEmail ? "Copied ✓" : "Copy",
        keywords: `email contact mail copy ${config.html.email}`,
        keepOpenOnRun: true,
        onExecute: () => {
          clearCopyTimer();
          navigator.clipboard?.writeText(config.html.email).catch(() => {});
          showToast("Email copied to clipboard", "success");
          setCopiedEmail(true);
          copyTimerRef.current = window.setTimeout(() => {
            setCopiedEmail(false);
            setOpen(false);
            copyTimerRef.current = null;
          }, 900);
        },
      },
      {
        id: "action-resume",
        group: "Recruiter & Quick Actions",
        title: "Open Resume / CV",
        subtitle: config.html.resumeUrl,
        badge: "PDF",
        keywords: "resume cv pdf download recruiter",
        onExecute: () => {
          window.open(config.html.resumeUrl, "_blank", "noopener,noreferrer");
        },
      },
      {
        id: "action-github",
        group: "Recruiter & Quick Actions",
        title: "Open GitHub",
        subtitle: `@${ARENA_CONFIG.github.handle}`,
        badge: "External",
        keywords: "github arena repo code profile contributions",
        onExecute: () => {
          window.open(
            ARENA_CONFIG.github.profileUrl,
            "_blank",
            "noopener,noreferrer"
          );
        },
      },
      {
        id: "action-linkedin",
        group: "Recruiter & Quick Actions",
        title: "Open LinkedIn",
        subtitle: "Raghvendra Singh",
        badge: "External",
        keywords: "linkedin profile connect social",
        onExecute: () => {
          window.open(
            "https://www.linkedin.com/in/raghvendra-singh-480ab536b/",
            "_blank",
            "noopener,noreferrer"
          );
        },
      },
      {
        id: "action-leetcode",
        group: "Recruiter & Quick Actions",
        title: "Open LeetCode Profile",
        subtitle: ARENA_CONFIG.leetcode.handle,
        badge: "External",
        keywords: "leetcode arena cp competitive programming profile",
        onExecute: () => {
          window.open(
            ARENA_CONFIG.leetcode.profileUrl,
            "_blank",
            "noopener,noreferrer"
          );
        },
      },
      {
        id: "action-codeforces",
        group: "Recruiter & Quick Actions",
        title: "Open Codeforces Profile",
        subtitle: ARENA_CONFIG.codeforces.handle,
        badge: "External",
        keywords: "codeforces arena cp competitive programming profile",
        onExecute: () => {
          window.open(
            ARENA_CONFIG.codeforces.profileUrl,
            "_blank",
            "noopener,noreferrer"
          );
        },
      },
      {
        id: "action-focus-desktop",
        group: "Recruiter & Quick Actions",
        title: "Focus / Reset 3D Desktop",
        subtitle: "Hero Interactive Workstation",
        shortcut: "F",
        keywords: "focus 3d desktop monitor computer hero",
        onExecute: () => triggerHeroAction("focus"),
      },
      {
        id: "action-terminal",
        group: "Recruiter & Quick Actions",
        title: "Open 3D Monitor Terminal",
        subtitle: "Interactive OS Terminal",
        shortcut: "`",
        keywords: "terminal cli os shell desktop hero",
        onExecute: () => triggerHeroAction("terminal"),
      },
    ];

    const systemItems: CommandItem[] = [
      {
        id: "system-view-mode",
        group: "System Controls",
        title: "Toggle 3D / Classic View",
        badge: classicView || prefersReducedMotion ? "Classic" : "3D Active",
        shortcut: "V",
        keywords: "3d classic spatial toggle view mode",
        onExecute: () => toggleClassicView(),
      },
      {
        id: "system-sound",
        group: "System Controls",
        title: "Mute / Unmute SFX",
        badge: soundEnabled ? "SFX On" : "Muted",
        shortcut: "M",
        keywords: "sound audio mute sfx effects",
        onExecute: () => toggleSound(),
      },
      {
        id: "system-shortcuts",
        group: "System Controls",
        title: "Keyboard Shortcuts Guide",
        shortcut: "?",
        keywords: "shortcuts help keys modal guide",
        onExecute: () => {
          window.dispatchEvent(new CustomEvent("raghav:toggle-shortcuts"));
        },
      },
    ];

    return [...sectionItems, ...appItems, ...quickActions, ...systemItems];
  }, [
    classicView,
    clearCopyTimer,
    copiedEmail,
    navigate,
    navigateSection,
    prefersReducedMotion,
    soundEnabled,
    toggleClassicView,
    toggleSound,
    triggerHeroAction,
  ]);

  const filteredItems = useMemo(
    () => commands.filter((item) => matchesCommand(item, query)),
    [commands, query]
  );

  const groupedSections = useMemo(() => {
    const map = new Map<CommandGroup, CommandItem[]>();
    GROUP_ORDER.forEach((group) => map.set(group, []));
    filteredItems.forEach((item) => {
      map.get(item.group)?.push(item);
    });
    return GROUP_ORDER.map((group) => ({
      group,
      items: map.get(group) ?? [],
    })).filter((entry) => entry.items.length > 0);
  }, [filteredItems]);

  useEffect(() => {
    if (activeIndex >= filteredItems.length) {
      setActiveIndex(0);
    }
  }, [filteredItems.length, activeIndex]);

  useEffect(() => {
    if (!keyNavRef.current) return;
    keyNavRef.current = false;
    itemRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const runItem = useCallback(
    (item: CommandItem | undefined) => {
      if (!item) return;
      playClickChime();
      item.onExecute();
      if (!item.keepOpenOnRun) {
        closePalette();
      }
    },
    [closePalette]
  );

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      playClickChime();
      closePalette();
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!filteredItems.length) return;
      keyNavRef.current = true;
      playHoverTick();
      setActiveIndex((prev) => (prev + 1) % filteredItems.length);
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!filteredItems.length) return;
      keyNavRef.current = true;
      playHoverTick();
      setActiveIndex(
        (prev) => (prev - 1 + filteredItems.length) % filteredItems.length
      );
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      runItem(filteredItems[activeIndex]);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="command-palette-portal"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          className="fixed inset-0 z-[60] flex items-start justify-center bg-[#09090B]/75 px-4 pt-[12vh] backdrop-blur-md"
          style={{ pointerEvents: open ? "auto" : "none" }}
          onClick={() => {
            playClickChime();
            closePalette();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Command Palette"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#E8B86D]/25 bg-[#121110]/95 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-center gap-3 border-b border-[#E8B86D]/20 bg-[#0E0D0C] px-4 py-3.5">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#FF7A1A]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder="Jump to section, launch app, or run command..."
                aria-label="Command search"
                className="w-full bg-transparent font-mono text-xs text-[#F5F0E6] outline-none placeholder:text-[#B8B0A4]/65"
              />
              <button
                type="button"
                onClick={() => {
                  playClickChime();
                  closePalette();
                }}
                className="cursor-target shrink-0 rounded border border-[#E8B86D]/25 bg-[#1A1816] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#E8B86D] transition hover:border-[#FF7A1A] hover:text-[#F5F0E6]"
              >
                ESC
              </button>
            </div>

            <div
              role="listbox"
              aria-label="Available commands"
              className="max-h-[54vh] overflow-y-auto py-2"
            >
              {groupedSections.length > 0 ? (
                (() => {
                  let flatIndex = -1;
                  return groupedSections.map(({ group, items }) => (
                    <div key={group} className="mb-2 last:mb-0">
                      <div className="px-4 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#E8B86D]/80">
                        {group}
                      </div>
                      <div>
                        {items.map((item) => {
                          flatIndex += 1;
                          const idx = flatIndex;
                          const selected = idx === activeIndex;
                          return (
                            <button
                              key={item.id}
                              ref={(el) => {
                                itemRefs.current[idx] = el;
                              }}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onMouseEnter={() => {
                                if (activeIndex !== idx) {
                                  playHoverTick();
                                  setActiveIndex(idx);
                                }
                              }}
                              onClick={() => runItem(item)}
                              className={`cursor-target flex w-full items-center justify-between gap-3 border-l-2 px-4 py-2.5 text-left transition-colors ${
                                selected
                                  ? "border-[#FF7A1A] bg-[#FF7A1A]/15 text-[#F5F0E6]"
                                  : "border-transparent text-[#B8B0A4] hover:text-[#F5F0E6]"
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="truncate text-sm font-medium text-[#F5F0E6]">
                                  {item.title}
                                </div>
                                {item.subtitle && (
                                  <div className="truncate font-mono text-[11px] text-[#B8B0A4]/80">
                                    {item.subtitle}
                                  </div>
                                )}
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                {item.badge && (
                                  <span
                                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                      item.id === "action-copy-email" &&
                                      copiedEmail
                                        ? "border-[#00CEA8]/60 bg-[#00CEA8]/15 text-[#00CEA8]"
                                        : "border-[#E8B86D]/25 bg-[#1A1816] text-[#E8B86D]"
                                    }`}
                                  >
                                    {item.badge}
                                  </span>
                                )}
                                {item.shortcut && (
                                  <kbd className="rounded border border-[#E8B86D]/25 bg-[#1A1816] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#E8B86D]">
                                    {item.shortcut}
                                  </kbd>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ));
                })()
              ) : (
                <div className="px-4 py-10 text-center font-mono text-xs text-[#B8B0A4]">
                  No commands match &quot;{query}&quot;
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[#E8B86D]/15 bg-[#0E0D0C] px-4 py-2.5 font-mono text-[10px] text-[#B8B0A4]">
              <div className="flex items-center gap-4">
                <span>↑↓ Navigate</span>
                <span>↵ Execute</span>
              </div>
              <span>ESC Close</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default CommandPalette;
