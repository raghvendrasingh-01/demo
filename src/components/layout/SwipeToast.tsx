import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";

import { useExperienceControls } from "../../context/ExperienceContext";
import type { ToastPayload, ToastTone } from "../../utils/toast";

const MAX_TOASTS = 3;
const AUTO_DISMISS_MS = 3200;

const TONE_DOT_COLORS: Record<ToastTone, string> = {
  info: "#FF7A1A",
  success: "#00CEA8",
  error: "#EF4444",
};

const ToastItem: React.FC<{
  toast: ToastPayload;
  reducedMotion: boolean;
  onDismiss: (id: string) => void;
}> = ({ toast, reducedMotion, onDismiss }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDismiss(toast.id);
    }, AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (Math.abs(info.offset.x) > 70 || Math.abs(info.velocity.x) > 350) {
      onDismiss(toast.id);
    }
  };

  return (
    <motion.div
      layout={!reducedMotion}
      role="status"
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.7}
      onDragEnd={handleDragEnd}
      initial={reducedMotion ? false : { opacity: 0, x: 24, scale: 0.96 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={
        reducedMotion
          ? { opacity: 0 }
          : { opacity: 0, x: 48, scale: 0.96 }
      }
      transition={{ duration: reducedMotion ? 0 : 0.18, ease: "easeOut" }}
      whileDrag={{ cursor: "grabbing" }}
      className="pointer-events-auto flex w-full cursor-grab touch-pan-y select-none items-center justify-between gap-3 border border-[#E8B86D]/25 bg-[#121110]/95 px-4 py-3 font-mono text-xs text-[#F5F0E6] shadow-[0_14px_40px_rgba(0,0,0,0.75)] backdrop-blur-md"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: TONE_DOT_COLORS[toast.tone] }}
        />
        <span className="break-words leading-snug">{toast.message}</span>
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
        className="shrink-0 px-1 font-mono text-xs text-[#B8B0A4] transition-colors hover:text-[#FF7A1A]"
      >
        ✕
      </button>
    </motion.div>
  );
};

const SwipeToast = () => {
  const { prefersReducedMotion } = useExperienceControls();
  const [toasts, setToasts] = useState<ToastPayload[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<ToastPayload>).detail;
      if (!detail || !detail.message) return;
      const item: ToastPayload = {
        id:
          detail.id ||
          `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        message: detail.message,
        tone: detail.tone || "info",
      };
      setToasts((prev) => [...prev, item].slice(-MAX_TOASTS));
    };

    window.addEventListener("raghav:toast", onToast);
    return () => window.removeEventListener("raghav:toast", onToast);
  }, []);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-24 z-[80] flex flex-col gap-2.5 md:inset-x-auto md:bottom-6 md:right-6 md:w-80"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <ToastItem
            key={toast.id}
            toast={toast}
            reducedMotion={prefersReducedMotion}
            onDismiss={dismiss}
          />
        ))}
      </AnimatePresence>
    </div>,
    document.body
  );
};

export default SwipeToast;
