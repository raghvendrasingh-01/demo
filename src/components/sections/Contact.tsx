import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { EarthCanvas } from "../canvas";
import { SectionWrapper } from "../../hoc";
import { fadeIn } from "../../utils/motion";
import { config } from "../../constants/config";
import { Header } from "../atoms/Header";
import { SpotlightCard } from "../atoms/SpotlightCard";
import { useExperienceControls } from "../../context/ExperienceContext";
import { playClickChime, playHoverTick } from "../../utils/sound";
import { showToast } from "../../utils/toast";

const INITIAL_STATE = Object.fromEntries(
  Object.keys(config.contact.form).map((input) => [input, ""])
);

const WEB3FORMS_ACCESS_KEY =
  import.meta.env.VITE_WEB3FORMS_ACCESS_KEY ||
  "1021e0a2-2d4b-480d-97c6-999ccbe6b40e";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const tileBaseClass =
  "cursor-target group flex items-center justify-between gap-3 rounded-xl border border-[#E8B86D]/20 bg-[#0E0D0C] px-4 py-3 text-left transition-colors duration-200 hover:border-[#FF7A1A]/65";

type SubmitStatus = "idle" | "sending" | "success" | "error";

const Contact = () => {
  const formRef = useRef<HTMLFormElement>(null);
  const resetTimerRef = useRef<number | null>(null);
  const { classicView, prefersReducedMotion, jumpToStage } =
    useExperienceControls();
  const [form, setForm] = useState(INITIAL_STATE);
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [statusMessage, setStatusMessage] = useState("");

  const disableMotionEffects = classicView || prefersReducedMotion;

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement> | undefined
  ) => {
    if (e === undefined) return;
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    if (status === "error") {
      setStatus("idle");
      setStatusMessage("");
    }
  };

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement> | undefined
  ) => {
    if (e === undefined) return;
    e.preventDefault();
    if (status === "sending") return;

    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();
    const trimmedMessage = form.message.trim();

    if (!trimmedName) {
      const msg = "Please enter your name before dispatching.";
      setStatus("error");
      setStatusMessage(msg);
      showToast(msg, "error");
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      const msg = "Please provide a valid email address.";
      setStatus("error");
      setStatusMessage(msg);
      showToast(msg, "error");
      return;
    }
    if (trimmedMessage.length < 10) {
      const msg = "Please write at least 10 characters in your message.";
      setStatus("error");
      setStatusMessage(msg);
      showToast(msg, "error");
      return;
    }

    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }

    if (!WEB3FORMS_ACCESS_KEY) {
      setStatus("error");
      setStatusMessage(
        `Direct form dispatch is not configured. Please email ${config.html.email} directly.`
      );
      showToast("Direct form dispatch is not configured", "error");
      return;
    }

    setStatus("sending");
    setStatusMessage("");

    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          access_key: WEB3FORMS_ACCESS_KEY,
          name: trimmedName,
          email: trimmedEmail,
          message: trimmedMessage,
          to_email: config.html.email,
        }),
      });

      const result = await response.json();

      if (result.success) {
        playClickChime();
        setForm(INITIAL_STATE);
        setStatus("success");
        setStatusMessage("Message dispatched — I'll reply shortly.");
        showToast("Signal transmitted — I'll reply soon", "success");
        resetTimerRef.current = window.setTimeout(() => {
          setStatus("idle");
          setStatusMessage("");
          resetTimerRef.current = null;
        }, 4000);
      } else {
        const msg =
          "Transmission failed. Please retry or email directly below.";
        setStatus("error");
        setStatusMessage(msg);
        showToast(msg, "error");
      }
    } catch {
      const msg =
        "Network error while sending. Please retry or email directly below.";
      setStatus("error");
      setStatusMessage(msg);
      showToast(msg, "error");
    }
  };

  return (
    <>
      <div className="flex flex-col-reverse gap-10 xl:mt-4 xl:flex-row">
        <motion.div
          variants={fadeIn("up", "tween", 0.08, 0.45)}
          className="flex flex-[0.75] flex-col gap-4"
        >
        <SpotlightCard
          disabled={disableMotionEffects}
          className="p-6 sm:p-8"
        >
          <Header useMotion={false} {...config.contact} />

          <form
            ref={formRef}
            onSubmit={handleSubmit}
            className="mt-8 flex flex-col gap-5"
          >
            {Object.keys(config.contact.form).map((input) => {
              const { span, placeholder } =
                config.contact.form[input as keyof typeof config.contact.form];
              const Component = input === "message" ? "textarea" : "input";

              return (
                <label key={input} className="flex flex-col">
                  <span className="mb-2.5 font-medium text-[#F5F0E6]">
                    {span}
                  </span>
                  <Component
                    required
                    type={input === "email" ? "email" : "text"}
                    name={input}
                    value={form[`${input}`]}
                    onChange={handleChange}
                    placeholder={placeholder}
                    className="rounded-xl border border-[#E8B86D]/20 bg-[#0E0D0C] px-5 py-3.5 font-medium text-[#F5F0E6] outline-none transition placeholder:text-[#B8B0A4]/60 focus:border-[#FF7A1A]"
                    {...(input === "message" && { rows: 5, minLength: 10 })}
                  />
                </label>
              );
            })}

            <AnimatePresence mode="wait">
              {(status === "success" || status === "error") && statusMessage && (
                <motion.div
                  key={status}
                  role="status"
                  aria-live="polite"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 font-mono text-xs ${
                    status === "success"
                      ? "border-[#00CEA8]/50 bg-[#00CEA8]/10 text-[#F5F0E6]"
                      : "border-[#FF7A1A]/65 bg-[#FF7A1A]/10 text-[#F5F0E6]"
                  }`}
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      status === "success" ? "bg-[#00CEA8]" : "bg-[#FF7A1A]"
                    }`}
                  />
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span>{statusMessage}</span>
                    {status === "error" && (
                      <a
                        href={`mailto:${config.html.email}`}
                        className="font-semibold text-[#FF7A1A] underline hover:text-[#E8B86D]"
                      >
                        {config.html.email}
                      </a>
                    )}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <button
                type="submit"
                disabled={status === "sending"}
                data-cursor-label="Send"
                onMouseEnter={() => playHoverTick()}
                className={`cursor-target shadow-primary w-fit rounded-xl px-8 py-3 font-semibold text-[#09090B] shadow-md outline-none transition ${
                  status === "sending"
                    ? "cursor-not-allowed bg-[#FF7A1A]/60"
                    : "bg-[#FF7A1A] hover:bg-[#ff8f3d]"
                }`}
              >
                {status === "sending"
                  ? "Sending..."
                  : status === "success"
                  ? "Sent ✓"
                  : "Send"}
              </button>

              {WEB3FORMS_ACCESS_KEY ? (
                <span className="font-mono text-[11px] text-[#B8B0A4]">
                  Direct Dispatch • Web3Forms
                </span>
              ) : (
                <a
                  href={`mailto:${config.html.email}`}
                  className="font-mono text-[11px] text-[#FF7A1A] underline hover:text-[#E8B86D]"
                >
                  Email directly: {config.html.email}
                </a>
              )}
            </div>
          </form>
        </SpotlightCard>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <a
            href={`mailto:${config.html.email}`}
            data-cursor-label="Email"
            onMouseEnter={() => playHoverTick()}
            onClick={() => {
              playClickChime();
              navigator.clipboard?.writeText(config.html.email).catch(() => {});
              showToast("Email copied to clipboard", "success");
            }}
            className={tileBaseClass}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                {!disableMotionEffects && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF7A1A] opacity-60" />
                )}
                <span className="relative h-2 w-2 rounded-full bg-[#FF7A1A]" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#F5F0E6]">
                  Email
                </p>
                <p className="truncate font-mono text-[11px] text-[#B8B0A4]">
                  {config.html.email}
                </p>
              </div>
            </div>
            <span className="shrink-0 font-mono text-sm text-[#E8B86D] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#FF7A1A]">
              →
            </span>
          </a>

          <a
            href="https://github.com/raghvendrasingh-01"
            target="_blank"
            rel="noopener noreferrer"
            data-cursor-label="GitHub"
            onMouseEnter={() => playHoverTick()}
            onClick={() => playClickChime()}
            className={tileBaseClass}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#00CEA8]" />
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#F5F0E6]">
                  GitHub
                </p>
                <p className="truncate font-mono text-[11px] text-[#B8B0A4]">
                  @raghvendrasingh-01
                </p>
              </div>
            </div>
            <span className="shrink-0 font-mono text-sm text-[#E8B86D] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#FF7A1A]">
              →
            </span>
          </a>

          <a
            href="https://www.linkedin.com/in/raghvendra-singh-480ab536b/"
            target="_blank"
            rel="noopener noreferrer"
            data-cursor-label="LinkedIn"
            onMouseEnter={() => playHoverTick()}
            onClick={() => playClickChime()}
            className={tileBaseClass}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#00CEA8]" />
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#F5F0E6]">
                  LinkedIn
                </p>
                <p className="truncate font-mono text-[11px] text-[#B8B0A4]">
                  Raghvendra Singh
                </p>
              </div>
            </div>
            <span className="shrink-0 font-mono text-sm text-[#E8B86D] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#FF7A1A]">
              →
            </span>
          </a>

          <button
            type="button"
            data-cursor-label="Arcade"
            onMouseEnter={() => playHoverTick()}
            onClick={() => {
              playClickChime();
              jumpToStage("projects");
            }}
            className={tileBaseClass}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                {!disableMotionEffects && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF7A1A] opacity-60" />
                )}
                <span className="relative h-2 w-2 rounded-full bg-[#FF7A1A]" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#F5F0E6]">
                  Live Arcade
                </p>
                <p className="truncate font-mono text-[11px] text-[#B8B0A4]">
                  5 Interactive Apps
                </p>
              </div>
            </div>
            <span className="shrink-0 font-mono text-sm text-[#E8B86D] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#FF7A1A]">
              →
            </span>
          </button>

          <a
            href={config.html.resumeUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-cursor-label="Resume"
            onMouseEnter={() => playHoverTick()}
            onClick={() => playClickChime()}
            className={`${tileBaseClass} sm:col-span-2`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#E8B86D]" />
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#F5F0E6]">
                  Resume / CV
                </p>
                <p className="truncate font-mono text-[11px] text-[#B8B0A4]">
                  Download PDF
                </p>
              </div>
            </div>
            <span className="shrink-0 font-mono text-sm text-[#E8B86D] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#FF7A1A]">
              →
            </span>
          </a>
        </div>
      </motion.div>

        <motion.div
          variants={fadeIn("up", "tween", 0.16, 0.45)}
          className="h-[460px] min-w-0 overflow-hidden rounded-2xl md:h-[600px] xl:min-h-[640px] xl:flex-1"
        >
          <EarthCanvas />
        </motion.div>
      </div>

      <footer className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#E8B86D]/15 pt-6 font-mono text-xs text-[#B8B0A4]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="text-[#F5F0E6]">
            © {new Date().getFullYear()} Raghvendra Singh
          </span>
          <span aria-hidden="true" className="text-[#E8B86D]/40">
            •
          </span>
          <span>IIIT Bhubaneswar</span>
        </div>
        <button
          type="button"
          data-cursor-label="Top"
          onMouseEnter={() => playHoverTick()}
          onClick={() => {
            playClickChime();
            jumpToStage("hero");
          }}
          className="cursor-target font-mono text-xs text-[#B8B0A4] transition-colors hover:text-[#FF7A1A]"
        >
          Back to Top ↑
        </button>
      </footer>
    </>
  );
};

export default SectionWrapper(Contact, "contact");
