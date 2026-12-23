"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

interface MotionPreferenceContextValue {
  reducedMotion: boolean;
  toggleReducedMotion: () => void;
}

const MotionPreferenceContext = createContext<MotionPreferenceContextValue>({
  reducedMotion: false,
  toggleReducedMotion: () => {},
});

const STORAGE_KEY = "church_gv_reduce_motion";

export function MotionPreferenceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "true") {
      setReducedMotion(true);
      document.documentElement.setAttribute("data-reduce-motion", "true");
    } else if (
      saved === null &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setReducedMotion(true);
      document.documentElement.setAttribute("data-reduce-motion", "true");
    }
  }, []);

  function toggleReducedMotion() {
    setReducedMotion((prev) => {
      const next = !prev;
      localStorage.setItem(STORAGE_KEY, String(next));
      if (next) {
        document.documentElement.setAttribute("data-reduce-motion", "true");
      } else {
        document.documentElement.removeAttribute("data-reduce-motion");
      }
      return next;
    });
  }

  return (
    <MotionPreferenceContext.Provider
      value={{ reducedMotion, toggleReducedMotion }}
    >
      {children}
    </MotionPreferenceContext.Provider>
  );
}

export function useMotionPreference() {
  return useContext(MotionPreferenceContext);
}

interface Tilt3DCardProps extends React.HTMLAttributes<HTMLDivElement> {
  maxTiltDeg?: number;
  spotlight?: boolean;
}

/**
 * Interactive 3D perspective card with pointer-tracking tilt & cursor-follow spotlight glow.
 * Automatically disables tilt on touch devices and when reduced-motion is enabled.
 */
export function Tilt3DCard({
  children,
  className,
  maxTiltDeg = 4,
  spotlight = true,
  ...props
}: Tilt3DCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const { reducedMotion } = useMotionPreference();
  const [style, setStyle] = useState<React.CSSProperties>({});
  const [glowPos, setGlowPos] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (reducedMotion) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * (maxTiltDeg * 2);
    const rotateX = (0.5 - py) * (maxTiltDeg * 2);

    setStyle({
      transform: `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-3px)`,
      transition: "transform 80ms ease-out",
    });

    if (spotlight) {
      setGlowPos({
        x: Math.round(px * 100),
        y: Math.round(py * 100),
        active: true,
      });
    }
  }

  function handleMouseLeave() {
    setStyle({
      transform: "perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)",
      transition: "transform 300ms cubic-bezier(0.22, 1, 0.36, 1)",
    });
    setGlowPos((prev) => ({ ...prev, active: false }));
  }

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={reducedMotion ? undefined : style}
      className={cn(
        "relative overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)]/90 bg-[var(--color-surface)]/95 backdrop-blur-md shadow-[var(--shadow-card)] transition-shadow duration-200 hover:border-[var(--color-primary)]/45 hover:shadow-[var(--shadow-elevated)]",
        className
      )}
      {...props}
    >
      {spotlight && !reducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: glowPos.active ? 1 : 0,
            background: `radial-gradient(280px circle at ${glowPos.x}% ${glowPos.y}%, rgba(45, 85, 214, 0.11), transparent 70%)`,
          }}
        />
      )}
      {children}
    </div>
  );
}

/**
 * Smooth requestAnimationFrame number counter for real KPI metrics.
 */
export function AnimatedCounter({
  value,
  durationMs = 650,
}: {
  value: number;
  durationMs?: number;
}) {
  const { reducedMotion } = useMotionPreference();
  const [display, setDisplay] = useState(value);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (reducedMotion || value === 0 || hasAnimated.current) {
      setDisplay(value);
      return;
    }
    hasAnimated.current = true;
    let rafId = 0;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * value));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplay(value);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs, reducedMotion]);

  return <>{display.toLocaleString("vi-VN")}</>;
}

/**
 * Subtle staggered entrance reveal for page sections.
 */
export function StaggerReveal({
  children,
  delayMs = 0,
  className,
}: {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}) {
  const { reducedMotion } = useMotionPreference();
  return (
    <div
      className={cn(!reducedMotion && "page-reveal", className)}
      style={!reducedMotion && delayMs > 0 ? { animationDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}

/**
 * Magnetic hover wrapper for high-priority CTA buttons (desktop pointer only).
 */
export function MagneticButton({
  children,
  strength = 6,
  className,
}: {
  children: React.ReactNode;
  strength?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { reducedMotion } = useMotionPreference();
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  function onMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (reducedMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setOffset({ x: dx * strength, y: dy * strength });
  }

  function onMouseLeave() {
    setOffset({ x: 0, y: 0 });
  }

  return (
    <div
      ref={ref}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      className={cn("inline-block transition-transform duration-150 ease-out", className)}
      style={
        reducedMotion
          ? undefined
          : { transform: `translate3d(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px, 0)` }
      }
    >
      {children}
    </div>
  );
}

/**
 * Interactive 3D Flip Card (Front / Back faces with smooth CSS 3D preserve-3d).
 */
export function Flip3DCard({
  front,
  back,
  className,
}: {
  front: React.ReactNode;
  back: React.ReactNode;
  className?: string;
}) {
  const [flipped, setFlipped] = useState(false);
  const { reducedMotion } = useMotionPreference();

  return (
    <div
      onClick={() => setFlipped((prev) => !prev)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setFlipped((prev) => !prev);
        }
      }}
      role="button"
      tabIndex={0}
      aria-pressed={flipped}
      className={cn("group relative cursor-pointer select-none", className)}
      style={{ perspective: "1200px" }}
    >
      <div
        className="relative h-full w-full transition-transform duration-500"
        style={{
          transformStyle: "preserve-3d",
          transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
          transitionDuration: reducedMotion ? "0ms" : "500ms",
        }}
      >
        <div
          className="h-full w-full"
          style={{ backfaceVisibility: "hidden" }}
        >
          {front}
        </div>
        <div
          className="absolute inset-0 h-full w-full"
          style={{
            backfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
          }}
        >
          {back}
        </div>
      </div>
    </div>
  );
}

