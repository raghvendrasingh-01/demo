import React, { useState, useRef } from "react";
import { motion } from "framer-motion";

import { EarthCanvas } from "../canvas";
import { SectionWrapper } from "../../hoc";
import { fadeIn } from "../../utils/motion";
import { config } from "../../constants/config";
import { Header } from "../atoms/Header";
import { SpotlightCard } from "../atoms/SpotlightCard";
import { useExperienceControls } from "../../context/ExperienceContext";
import { playClickChime, playHoverTick } from "../../utils/sound";

const INITIAL_STATE = Object.fromEntries(
  Object.keys(config.contact.form).map((input) => [input, ""])
);

const WEB3FORMS_ACCESS_KEY = "1021e0a2-2d4b-480d-97c6-999ccbe6b40e";

const tileBaseClass =
  "cursor-target group flex items-center justify-between gap-3 rounded-xl border border-[#E8B86D]/20 bg-[#0E0D0C] px-4 py-3 text-left transition-colors duration-200 hover:border-[#FF7A1A]/65";

const Contact = () => {
  const formRef = useRef<HTMLFormElement>(null);
  const { classicView, prefersReducedMotion, jumpToStage } =
    useExperienceControls();
  const [form, setForm] = useState(INITIAL_STATE);
  const [loading, setLoading] = useState(false);

  const disableMotionEffects = classicView || prefersReducedMotion;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement> | undefined
  ) => {
    if (e === undefined) return;
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
  };

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement> | undefined
  ) => {
    if (e === undefined) return;
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          access_key: WEB3FORMS_ACCESS_KEY,
          name: form.name,
          email: form.email,
          message: form.message,
          to_email: config.html.email,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setLoading(false);
        playClickChime();
        alert("Thank you. I will get back to you as soon as possible.");
        setForm(INITIAL_STATE);
      } else {
        setLoading(false);
        alert("Something went wrong. Please try again.");
      }
    } catch (error) {
      setLoading(false);
      console.log(error);
      alert("Something went wrong. Please try again.");
    }
  };

  return (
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
                    type={input === "email" ? "email" : "text"}
                    name={input}
                    value={form[`${input}`]}
                    onChange={handleChange}
                    placeholder={placeholder}
                    className="rounded-xl border border-[#E8B86D]/20 bg-[#0E0D0C] px-5 py-3.5 font-medium text-[#F5F0E6] outline-none transition placeholder:text-[#B8B0A4]/60 focus:border-[#FF7A1A]"
                    {...(input === "message" && { rows: 5 })}
                  />
                </label>
              );
            })}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <button
                type="submit"
                data-cursor-label="Send"
                onMouseEnter={() => playHoverTick()}
                className="cursor-target shadow-primary w-fit rounded-xl bg-[#FF7A1A] px-8 py-3 font-semibold text-[#09090B] shadow-md outline-none transition hover:bg-[#ff8f3d]"
              >
                {loading ? "Sending..." : "Send"}
              </button>

              <span className="font-mono text-[11px] text-[#B8B0A4]">
                Direct Dispatch • Web3Forms
              </span>
            </div>
          </form>
        </SpotlightCard>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <a
            href={`mailto:${config.html.email}`}
            data-cursor-label="Email"
            onMouseEnter={() => playHoverTick()}
            onClick={() => playClickChime()}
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
                  6 Interactive Apps
                </p>
              </div>
            </div>
            <span className="shrink-0 font-mono text-sm text-[#E8B86D] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#FF7A1A]">
              →
            </span>
          </button>
        </div>
      </motion.div>

      <motion.div
        variants={fadeIn("up", "tween", 0.16, 0.45)}
        className="h-[460px] min-w-0 overflow-hidden rounded-2xl md:h-[600px] xl:min-h-[640px] xl:flex-1"
      >
        <EarthCanvas />
      </motion.div>
    </div>
  );
};

export default SectionWrapper(Contact, "contact");
