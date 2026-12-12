import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { styles } from "../../constants/styles";
import { liveApps, navLinks } from "../../constants";
import { logo, menu, close } from "../../assets";
import { config } from "../../constants/config";
import {
  PORTFOLIO_STAGES,
  useExperience,
} from "../../context/ExperienceContext";
import { playClickChime, playHoverTick } from "../../utils/sound";

const Navbar = () => {
  const [toggle, setToggle] = useState(false);
  const [appsOpen, setAppsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const dropdownRef = useRef<HTMLLIElement>(null);

  const { activeStage, soundEnabled, toggleSound, jumpToStage } =
    useExperience();

  const activeNavId = PORTFOLIO_STAGES[activeStage]?.id || "";
  const isMac =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
  const paletteKeyLabel = isMac ? "⌘K" : "Ctrl K";

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 80);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setAppsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAppsOpen(false);
        setToggle(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <nav
      className={`${styles.paddingX} fixed top-0 z-40 flex w-full items-center bg-transparent py-4`}
    >
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between">
        <Link
          to="/"
          className="cursor-target flex shrink-0 items-center gap-2"
          onClick={() => {
            playClickChime();
            jumpToStage("hero");
          }}
        >
          <img src={logo} alt="logo" className="h-8 w-8 object-contain sm:h-9 sm:w-9" />
          <p className="font-display flex cursor-pointer whitespace-nowrap text-[15px] font-bold text-[#F5F0E6] sm:text-[18px]">
            {config.html.title}
          </p>
        </Link>

        {/* Desktop Nav */}
        <ul
          className={`hidden list-none flex-row items-center gap-7 rounded-full px-4 py-1.5 transition-all duration-300 md:flex ${
            scrolled
              ? "bg-[#121110]/85 shadow-[0_8px_28px_rgba(0,0,0,0.45)] backdrop-blur-md"
              : "bg-transparent"
          }`}
        >
          {navLinks.map((nav) => {
            const isActive = activeNavId === nav.id;
            return (
              <li
                key={nav.id}
                className={`${
                  isActive ? "text-[#F5F0E6]" : "text-[#A8A29E]"
                } cursor-pointer font-mono text-xs font-medium uppercase tracking-wider transition-colors hover:text-[#F5F0E6]`}
              >
                <a
                  href={`#${nav.id}`}
                  aria-keyshortcuts={nav.id === "arena" ? "r" : nav.id.charAt(0)}
                  title={`${nav.title} (${(nav.id === "arena" ? "R" : nav.id.charAt(0)).toUpperCase()})`}
                  className="cursor-target relative inline-flex flex-col items-center py-1"
                  onMouseEnter={() => playHoverTick()}
                  onClick={(e) => {
                    e.preventDefault();
                    jumpToStage(nav.id);
                  }}
                >
                  <span>{nav.title}</span>
                  {isActive && (
                    <span className="absolute -bottom-0.5 left-0 right-0 h-[2px] rounded-full bg-[#FF7A1A]" />
                  )}
                </a>
              </li>
            );
          })}

          {/* Live Apps Dropdown */}
          <li ref={dropdownRef} className="relative">
            <button
              type="button"
              onMouseEnter={() => playHoverTick()}
              onClick={() => {
                playClickChime();
                setAppsOpen((prev) => !prev);
              }}
              aria-expanded={appsOpen}
              className="cursor-target flex items-center gap-2 rounded-full border border-[#FF7A1A]/50 bg-[#FF7A1A]/15 px-3.5 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#F5F0E6] transition hover:border-[#FF7A1A] hover:bg-[#FF7A1A]/25"
            >
              <span className="h-2 w-2 rounded-full bg-[#FF7A1A] shadow-[0_0_8px_#FF7A1A]" />
              <span>Live Apps</span>
              <span className="rounded-full border border-[#E8B86D]/25 bg-[#121110]/85 px-1.5 py-0.5 font-mono text-[10px] text-[#E8B86D]">
                {liveApps.length}
              </span>
            </button>

            {appsOpen && (
              <div className="absolute right-0 top-12 z-50 w-72 rounded-xl border border-[#E8B86D]/20 bg-[#121110]/95 p-2 shadow-2xl backdrop-blur-xl">
                <div className="px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#E8B86D]">
                  Embedded Portfolio Apps
                </div>
                <div className="mt-1 space-y-1">
                  {liveApps.map((app) => (
                    <a
                      key={app.id}
                      href={app.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onMouseEnter={() => playHoverTick()}
                      onClick={(e) => {
                        e.preventDefault();
                        playClickChime();
                        setAppsOpen(false);
                        if (/^https?:\/\//i.test(app.liveUrl)) {
                          window.open(
                            app.liveUrl,
                            "_blank",
                            "noopener,noreferrer"
                          );
                        }
                      }}
                      className="cursor-target flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-[#FF7A1A]/10"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[#F5F0E6]">
                          {app.title}
                        </div>
                        <div className="truncate text-[11px] text-[#A8A29E]">
                          {app.subtitle}
                        </div>
                      </div>
                      <span
                        className="shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold"
                        style={{
                          backgroundColor: `${app.accent}25`,
                          color: app.accent,
                        }}
                      >
                        {app.badge}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </li>

          <li>
            <button
              type="button"
              data-cursor-label="Search"
              onMouseEnter={() => playHoverTick()}
              onClick={() => {
                playClickChime();
                window.dispatchEvent(
                  new CustomEvent("raghav:toggle-command-palette")
                );
              }}
              className="cursor-target rounded-lg border border-[#E8B86D]/25 bg-[#121110]/80 px-2.5 py-1.5 font-mono text-[11px] text-[#E8B86D] transition hover:border-[#FF7A1A] hover:text-[#F5F0E6]"
            >
              {paletteKeyLabel}
            </button>
          </li>

          <li>
            <a
              href={config.html.resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-cursor-label="Resume"
              onMouseEnter={() => playHoverTick()}
              onClick={() => playClickChime()}
              className="cursor-target inline-flex items-center rounded-full border border-[#E8B86D]/25 bg-[#121110]/80 px-3.5 py-1.5 font-mono text-xs font-medium uppercase tracking-wider text-[#F5F0E6] transition hover:border-[#FF7A1A]"
            >
              Resume
            </a>
          </li>

          <li>
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? "Mute UI sounds" : "Enable UI sounds"}
              title={soundEnabled ? "Sound Effects: On" : "Sound Effects: Muted"}
              className={`cursor-target flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-xs font-medium uppercase tracking-wider transition ${
                soundEnabled
                  ? "border-[#FF7A1A]/60 bg-[#FF7A1A]/15 text-[#FF7A1A]"
                  : "border-[#E8B86D]/25 bg-[#121110]/85 text-[#A8A29E] hover:border-[#FF7A1A] hover:text-[#F5F0E6]"
              }`}
            >
              {soundEnabled ? (
                <svg
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
                  />
                </svg>
              ) : (
                <svg
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"
                  />
                </svg>
              )}
              <span>{soundEnabled ? "SFX On" : "SFX"}</span>
            </button>
          </li>
        </ul>

        <div className="flex flex-1 items-center justify-end gap-2 md:hidden">
          <button
            type="button"
            data-cursor-label="Search"
            onClick={() => {
              playClickChime();
              window.dispatchEvent(
                new CustomEvent("raghav:toggle-command-palette")
              );
            }}
            className="cursor-target shrink-0 whitespace-nowrap rounded-lg border border-[#E8B86D]/25 bg-[#121110]/85 px-2 py-1 font-mono text-[10px] text-[#E8B86D] transition hover:border-[#FF7A1A] hover:text-[#F5F0E6]"
          >
            {paletteKeyLabel}
          </button>

          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? "Mute UI sounds" : "Enable UI sounds"}
            className={`cursor-target shrink-0 whitespace-nowrap rounded-full border px-2 py-1 font-mono text-[10px] font-medium uppercase tracking-wider ${
              soundEnabled
                ? "border-[#FF7A1A]/60 bg-[#FF7A1A]/15 text-[#FF7A1A]"
                : "border-[#E8B86D]/25 bg-[#121110]/85 text-[#A8A29E]"
            }`}
          >
            {soundEnabled ? "SFX On" : "Muted"}
          </button>

          <button
            type="button"
            aria-label={toggle ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={toggle}
            onClick={() => setToggle(!toggle)}
            className="cursor-target flex h-[26px] w-[26px] shrink-0 cursor-pointer items-center justify-center"
          >
            <img
              src={toggle ? close : menu}
              alt=""
              className="h-[26px] w-[26px] object-contain"
            />
          </button>

          <div
            className={`${
              !toggle ? "hidden" : "flex"
            } absolute right-0 top-16 z-50 mx-4 my-2 w-64 flex-col gap-4 rounded-xl border border-[#E8B86D]/25 bg-[#121110]/95 p-5 shadow-2xl backdrop-blur-xl`}
          >
            <ul className="flex list-none flex-col items-start gap-3">
              {navLinks.map((nav) => (
                <li
                  key={nav.id}
                  className={`cursor-pointer font-mono text-xs font-medium uppercase tracking-wider ${
                    activeNavId === nav.id ? "text-[#F5F0E6]" : "text-[#A8A29E]"
                  }`}
                >
                  <a
                    href={`#${nav.id}`}
                    className="cursor-target inline-block"
                    onClick={(e) => {
                      e.preventDefault();
                      setToggle(false);
                      jumpToStage(nav.id);
                    }}
                  >
                    {nav.title}
                  </a>
                </li>
              ))}
            </ul>

            <div className="border-t border-[#E8B86D]/20 pt-3">
              <div className="mb-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#E8B86D]">
                Live Apps ({liveApps.length})
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {liveApps.map((app) => (
                  <a
                    key={app.id}
                    href={app.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      e.preventDefault();
                      playClickChime();
                      setToggle(false);
                      if (/^https?:\/\//i.test(app.liveUrl)) {
                        window.open(
                          app.liveUrl,
                          "_blank",
                          "noopener,noreferrer"
                        );
                      }
                    }}
                    className="cursor-target rounded-lg border border-[#E8B86D]/20 bg-[#1A1816] px-2.5 py-1.5 text-left font-mono text-[11px] font-medium text-[#F5F0E6] transition hover:border-[#FF7A1A]"
                  >
                    {app.command}
                  </a>
                ))}
              </div>
            </div>

            <a
              href={config.html.resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-cursor-label="Resume"
              onClick={() => {
                playClickChime();
                setToggle(false);
              }}
              className="cursor-target flex items-center justify-between rounded-xl border border-[#E8B86D]/25 bg-[#121110]/80 px-3.5 py-2 font-mono text-xs font-medium uppercase tracking-wider text-[#F5F0E6] transition hover:border-[#FF7A1A]"
            >
              <span>Resume</span>
              <span className="text-[#E8B86D]">PDF →</span>
            </a>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
