import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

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
  const navigate = useNavigate();
  const [toggle, setToggle] = useState(false);
  const [appsOpen, setAppsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const dropdownRef = useRef<HTMLLIElement>(null);

  const { activeStage, soundEnabled, toggleSound, jumpToStage } =
    useExperience();

  const activeNavId = PORTFOLIO_STAGES[activeStage]?.id || "";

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
      className={`${
        styles.paddingX
      } fixed top-0 z-40 flex w-full items-center py-4 transition-colors duration-300 ${
        scrolled
          ? "border-b border-white/10 bg-primary/85 backdrop-blur-lg"
          : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between">
        <Link
          to="/"
          className="flex items-center gap-2.5"
          onClick={() => {
            playClickChime();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          <img src={logo} alt="logo" className="h-9 w-9 object-contain" />
          <p className="flex cursor-pointer text-[17px] font-bold text-white sm:text-[18px]">
            {config.html.title}
          </p>
        </Link>

        {/* Desktop Nav */}
        <ul className="hidden list-none flex-row items-center gap-7 md:flex">
          {navLinks.map((nav) => {
            const isActive = activeNavId === nav.id;
            return (
              <li
                key={nav.id}
                className={`${
                  isActive ? "text-white" : "text-secondary"
                } cursor-pointer text-[15px] font-medium transition-colors hover:text-white`}
              >
                <a
                  href={`#${nav.id}`}
                  onMouseEnter={() => playHoverTick()}
                  onClick={(e) => {
                    e.preventDefault();
                    jumpToStage(nav.id);
                  }}
                >
                  {nav.title}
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
              className="flex items-center gap-2 rounded-full border border-[#915EFF]/50 bg-[#915EFF]/15 px-3.5 py-1.5 text-[13px] font-semibold text-white transition hover:border-[#00cea8] hover:bg-[#915EFF]/25"
            >
              <span className="h-2 w-2 rounded-full bg-[#00cea8] shadow-[0_0_8px_#00cea8]" />
              <span>Live Apps</span>
              <span className="rounded-full bg-white/15 px-1.5 py-0.5 font-mono text-[10px]">
                {liveApps.length}
              </span>
            </button>

            {appsOpen && (
              <div className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-white/15 bg-[#09071d]/95 p-2 shadow-2xl backdrop-blur-xl">
                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-secondary">
                  Embedded Portfolio Apps
                </div>
                <div className="mt-1 space-y-1">
                  {liveApps.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onMouseEnter={() => playHoverTick()}
                      onClick={() => {
                        playClickChime();
                        setAppsOpen(false);
                        navigate(app.route);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-white/10"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-white">
                          {app.title}
                        </div>
                        <div className="truncate text-[11px] text-secondary">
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
                    </button>
                  ))}
                </div>
              </div>
            )}
          </li>

          {/* Optional Audio Toggle (Muted by default) */}
          <li>
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? "Mute UI sounds" : "Enable UI sounds"}
              title={soundEnabled ? "Sound Effects: On" : "Sound Effects: Muted"}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                soundEnabled
                  ? "border-[#00cea8]/60 bg-[#00cea8]/15 text-[#00cea8]"
                  : "border-white/15 bg-white/5 text-secondary hover:border-white/30 hover:text-white"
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

        {/* Mobile Controls */}
        <div className="flex flex-1 items-center justify-end gap-3 md:hidden">
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? "Mute UI sounds" : "Enable UI sounds"}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
              soundEnabled
                ? "border-[#00cea8]/60 bg-[#00cea8]/15 text-[#00cea8]"
                : "border-white/15 bg-white/5 text-secondary"
            }`}
          >
            {soundEnabled ? "SFX On" : "Muted"}
          </button>

          <img
            src={toggle ? close : menu}
            alt="menu"
            className="h-[26px] w-[26px] cursor-pointer object-contain"
            onClick={() => setToggle(!toggle)}
          />

          <div
            className={`${
              !toggle ? "hidden" : "flex"
            } black-gradient absolute right-0 top-16 z-50 mx-4 my-2 w-64 flex-col gap-4 rounded-2xl border border-white/15 p-5 shadow-2xl`}
          >
            <ul className="flex list-none flex-col items-start gap-3">
              {navLinks.map((nav) => (
                <li
                  key={nav.id}
                  className={`cursor-pointer text-[15px] font-medium ${
                    activeNavId === nav.id ? "text-white" : "text-secondary"
                  }`}
                >
                  <a
                    href={`#${nav.id}`}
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

            <div className="border-t border-white/10 pt-3">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#00cea8]">
                Live Apps ({liveApps.length})
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {liveApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      playClickChime();
                      setToggle(false);
                      navigate(app.route);
                    }}
                    className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-left text-[11px] font-medium text-white"
                  >
                    {app.command}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
