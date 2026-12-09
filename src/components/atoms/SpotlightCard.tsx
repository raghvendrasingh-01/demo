import {
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";

interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  tilt?: boolean;
  maxTilt?: number;
  lift?: boolean;
  disabled?: boolean;
}

export const SpotlightCard = ({
  children,
  className = "",
  style,
  tilt = false,
  maxTilt = 4.5,
  lift = false,
  disabled = false,
  onMouseMove,
  onMouseEnter,
  onMouseLeave,
  ...rest
}: SpotlightCardProps) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [canAnimate, setCanAnimate] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setCanAnimate(fine.matches && !reduce.matches);
    update();
    fine.addEventListener("change", update);
    reduce.addEventListener("change", update);
    return () => {
      fine.removeEventListener("change", update);
      reduce.removeEventListener("change", update);
    };
  }, []);

  const active = !disabled && canAnimate;

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (active && cardRef.current) {
      const el = cardRef.current;
      const rect = el.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      el.style.setProperty("--mouse-x", `${x.toFixed(1)}px`);
      el.style.setProperty("--mouse-y", `${y.toFixed(1)}px`);

      if (tilt) {
        const nx = (x / Math.max(1, rect.width) - 0.5) * 2;
        const ny = (y / Math.max(1, rect.height) - 0.5) * 2;
        const cap = Math.min(4.5, Math.max(0, maxTilt));
        const rx = (-ny * cap).toFixed(2);
        const ry = (nx * cap).toFixed(2);
        el.style.transform = `perspective(1100px) rotateX(${rx}deg) rotateY(${ry}deg)${
          lift ? " translateY(-4px)" : ""
        }`;
      }
    }
    onMouseMove?.(e);
  };

  const handleMouseEnter = (e: MouseEvent<HTMLDivElement>) => {
    if (active) {
      setHovered(true);
    }
    onMouseEnter?.(e);
  };

  const handleMouseLeave = (e: MouseEvent<HTMLDivElement>) => {
    setHovered(false);
    if (cardRef.current && tilt) {
      cardRef.current.style.transform = "";
    }
    onMouseLeave?.(e);
  };

  const liftClass =
    lift && !tilt && active ? "hover:-translate-y-1 ease-[cubic-bezier(0.22,1,0.36,1)]" : "";

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`relative isolate overflow-hidden rounded-2xl border border-[#E8B86D]/20 bg-[#121110]/95 transition-all duration-300 ${
        active ? "hover:border-[#FF7A1A]/65" : ""
      } ${liftClass} ${className}`}
      style={{
        transition:
          tilt && hovered && active
            ? "transform 160ms ease-out, border-color 300ms ease, box-shadow 300ms ease"
            : undefined,
        ...style,
      }}
      {...rest}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 transition-opacity duration-300"
        style={{
          borderRadius: "inherit",
          opacity: hovered && active ? 1 : 0,
          background:
            "radial-gradient(360px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(255, 122, 26, 0.16), transparent 65%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px z-10 transition-opacity duration-300"
        style={{
          borderRadius: "inherit",
          opacity: hovered && active ? 1 : 0,
          padding: "1px",
          background:
            "radial-gradient(300px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(255, 122, 26, 0.72), transparent 65%)",
          WebkitMask:
            "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        }}
      />
      {children}
    </div>
  );
};
