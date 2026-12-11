import React, { useCallback, useEffect, useRef, useState } from "react";

import { useExperienceControls } from "../../context/ExperienceContext";

interface DecryptedTextProps {
  text: string;
  className?: string;
  trigger?: "view" | "hover" | "both";
  accentColor?: string;
}

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/•_";
const DURATION_MS = 450;
const SCRAMBLE_TICK_MS = 38;

interface DisplayChar {
  char: string;
  accent: boolean;
}

export const DecryptedText: React.FC<DecryptedTextProps> = ({
  text,
  className = "",
  trigger = "both",
  accentColor = "#FF7A1A",
}) => {
  const { prefersReducedMotion } = useExperienceControls();
  const containerRef = useRef<HTMLSpanElement>(null);
  const rafRef = useRef<number>(0);
  const hasViewedRef = useRef(false);
  const [displayChars, setDisplayChars] = useState<DisplayChar[] | null>(null);

  const cancelAnimation = useCallback(() => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
  }, []);

  const startDecode = useCallback(() => {
    if (prefersReducedMotion || typeof window === "undefined") {
      setDisplayChars(null);
      return;
    }

    cancelAnimation();
    const targetChars = text.split("");
    const total = targetChars.length;
    if (total === 0) {
      setDisplayChars(null);
      return;
    }

    const startTime = performance.now();
    let lastScrambleAt = 0;
    const waveSize = Math.max(2, Math.ceil(total * 0.16));
    let currentGlyphs = targetChars.map((ch) =>
      /\s/.test(ch)
        ? ch
        : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
    );

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / DURATION_MS);
      const resolvedCount = Math.floor(progress * total);

      if (progress >= 1) {
        rafRef.current = 0;
        setDisplayChars(null);
        return;
      }

      if (now - lastScrambleAt >= SCRAMBLE_TICK_MS) {
        lastScrambleAt = now;
        currentGlyphs = targetChars.map((ch, idx) => {
          if (idx < resolvedCount || /\s/.test(ch)) return ch;
          return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        });
      }

      const nextDisplay: DisplayChar[] = targetChars.map((ch, idx) => {
        if (idx < resolvedCount || /\s/.test(ch)) {
          return { char: ch, accent: false };
        }
        return {
          char: currentGlyphs[idx],
          accent: idx < resolvedCount + waveSize,
        };
      });

      setDisplayChars(nextDisplay);
      rafRef.current = window.requestAnimationFrame(step);
    };

    rafRef.current = window.requestAnimationFrame(step);
  }, [text, prefersReducedMotion, cancelAnimation]);

  useEffect(() => {
    hasViewedRef.current = false;
    cancelAnimation();
    setDisplayChars(null);
    return cancelAnimation;
  }, [text, cancelAnimation]);

  useEffect(() => {
    if (prefersReducedMotion) return undefined;
    if (trigger !== "view" && trigger !== "both") return undefined;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !hasViewedRef.current) {
          hasViewedRef.current = true;
          startDecode();
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [trigger, prefersReducedMotion, startDecode]);

  if (prefersReducedMotion) {
    return <span className={className}>{text}</span>;
  }

  const handleMouseEnter = () => {
    if (trigger === "hover" || trigger === "both") {
      startDecode();
    }
  };

  return (
    <span
      ref={containerRef}
      aria-label={text}
      onMouseEnter={handleMouseEnter}
      className={className}
    >
      {displayChars ? (
        <span aria-hidden="true">
          {displayChars.map((item, idx) => (
            <span
              key={idx}
              style={item.accent ? { color: accentColor } : undefined}
            >
              {item.char}
            </span>
          ))}
        </span>
      ) : (
        <span aria-hidden="true">{text}</span>
      )}
    </span>
  );
};
