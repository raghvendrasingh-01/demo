import React, { useState, useRef } from "react";
import { motion } from "framer-motion";

import { EarthCanvas } from "../canvas";
import { SectionWrapper } from "../../hoc";
import { fadeIn } from "../../utils/motion";
import { config } from "../../constants/config";
import { Header } from "../atoms/Header";
import { playClickChime } from "../../utils/sound";

const INITIAL_STATE = Object.fromEntries(
  Object.keys(config.contact.form).map((input) => [input, ""])
);

// Get your free access key from https://web3forms.com/
const WEB3FORMS_ACCESS_KEY = "1021e0a2-2d4b-480d-97c6-999ccbe6b40e";

const Contact = () => {
  const formRef = useRef<HTMLFormElement>(null);
  const [form, setForm] = useState(INITIAL_STATE);
  const [loading, setLoading] = useState(false);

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
        className="bg-black-100/90 flex-[0.75] rounded-2xl border border-white/10 p-6 sm:p-8"
      >
        <Header useMotion={false} {...config.contact} />

        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="mt-10 flex flex-col gap-6"
        >
          {Object.keys(config.contact.form).map((input) => {
            const { span, placeholder } =
              config.contact.form[input as keyof typeof config.contact.form];
            const Component = input === "message" ? "textarea" : "input";

            return (
              <label key={input} className="flex flex-col">
                <span className="mb-3 font-medium text-white">{span}</span>
                <Component
                  type={input === "email" ? "email" : "text"}
                  name={input}
                  value={form[`${input}`]}
                  onChange={handleChange}
                  placeholder={placeholder}
                  className="bg-tertiary placeholder:text-secondary rounded-lg border border-white/10 px-6 py-4 font-medium text-white outline-none transition focus:border-[#915EFF]"
                  {...(input === "message" && { rows: 6 })}
                />
              </label>
            );
          })}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              type="submit"
              className="bg-gradient-to-r from-[#915EFF] to-[#00cea8] shadow-primary w-fit rounded-xl px-8 py-3 font-bold text-white shadow-md outline-none transition hover:brightness-110"
            >
              {loading ? "Sending..." : "Send"}
            </button>

            <a
              href={`mailto:${config.html.email}`}
              className="text-xs font-medium text-secondary underline decoration-white/25 underline-offset-4 hover:text-white"
            >
              {config.html.email}
            </a>
          </div>
        </form>
      </motion.div>

      <motion.div
        variants={fadeIn("up", "tween", 0.16, 0.45)}
        className="h-[460px] md:h-[600px] xl:min-h-[640px] xl:flex-1"
      >
        <EarthCanvas />
      </motion.div>
    </div>
  );
};

export default SectionWrapper(Contact, "contact");
