"use client";

import { useEffect, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { TRANSITION_DURATION_MS, easeOutQuart } from "@/lib/wrapped-timeline";

export const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const;
export const SHEET_TRANSITION_S = TRANSITION_DURATION_MS / 1000;

const numberFormat = new Intl.NumberFormat("en-US");

export function MaskedReveal({
  children,
  active,
  delay = 0.04,
  duration = 0.48,
  nonBlank = false,
  className = "",
}: {
  children: ReactNode;
  active: boolean;
  delay?: number;
  duration?: number;
  nonBlank?: boolean;
  className?: string;
}) {
  if (!active) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div className={`wrapped-mask ${className}`}>
      <motion.div
        initial={nonBlank ? { y: "8%", opacity: 0.94 } : { y: "105%", opacity: 0 }}
        animate={{ y: "0%", opacity: 1 }}
        transition={{ duration, delay, ease: EDITORIAL_EASE }}
      >
        {children}
      </motion.div>
    </div>
  );
}

export function AnimatedRule({
  active,
  delay = 0.1,
  duration = 0.46,
  className = "",
}: {
  active: boolean;
  delay?: number;
  duration?: number;
  className?: string;
}) {
  if (!active) {
    return <div className={`wrapped-rule-line ${className}`} aria-hidden="true" />;
  }

  return (
    <motion.div
      className={`wrapped-rule-line ${className}`}
      aria-hidden="true"
      initial={{ scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ duration, delay, ease: EDITORIAL_EASE }}
      style={{ transformOrigin: "left" }}
    />
  );
}

export function AnimatedBar({
  widthPct,
  accent = false,
  active,
  delay = 0.24,
  duration = 0.58,
}: {
  widthPct: number;
  accent?: boolean;
  active: boolean;
  delay?: number;
  duration?: number;
}) {
  const fillClass = `wrapped-bar-fill ${accent ? "is-accent" : ""}`;
  if (!active) {
    return <div className={fillClass} style={{ width: `${widthPct}%` }} />;
  }

  return (
    <motion.div
      className={fillClass}
      style={{ width: `${widthPct}%`, transformOrigin: "left" }}
      initial={{ scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ duration, delay, ease: EDITORIAL_EASE }}
    />
  );
}

export function AnimatedPlate({
  children,
  active,
  delay = 0.12,
  duration = 0.58,
  nonBlank = false,
  className = "",
}: {
  children: ReactNode;
  active: boolean;
  delay?: number;
  duration?: number;
  nonBlank?: boolean;
  className?: string;
}) {
  if (!active) {
    return <div className={`wrapped-plate-clip ${className}`}>{children}</div>;
  }

  return (
    <div className={`wrapped-plate-clip ${className}`}>
      <motion.div
        className="wrapped-plate-inner"
        initial={nonBlank ? { scale: 1.025, opacity: 0.94 } : { scale: 1.045, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration, delay, ease: EDITORIAL_EASE }}
      >
        {children}
      </motion.div>
    </div>
  );
}

export function StaggerRow({
  children,
  active,
  delay = 0.2,
  duration = 0.4,
  offsetY = 12,
  className = "",
}: {
  children: ReactNode;
  active: boolean;
  delay?: number;
  duration?: number;
  offsetY?: number;
  className?: string;
}) {
  if (!active) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: offsetY }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration, delay, ease: EDITORIAL_EASE }}
    >
      {children}
    </motion.div>
  );
}

export function DelayedAnimatedNumber({
  value,
  disabled,
  delayMs = 60,
  durationMs = 740,
}: {
  value: number;
  disabled: boolean;
  delayMs?: number;
  durationMs?: number;
}) {
  const [display, setDisplay] = useState(disabled ? value : 0);

  useEffect(() => {
    if (disabled || value <= 0) {
      setDisplay(value);
      return;
    }

    let raf = 0;
    const start = performance.now() + delayMs;
    const tick = (now: number) => {
      if (now < start) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const t = Math.min(1, (now - start) / durationMs);
      setDisplay(Math.round(value * easeOutQuart(t)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    setDisplay(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, disabled, delayMs, durationMs]);

  return <>{numberFormat.format(display)}</>;
}
