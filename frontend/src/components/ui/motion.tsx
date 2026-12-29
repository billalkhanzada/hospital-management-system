"use client";
import { LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, type ReactNode } from "react";
import { formatNumber } from "@/utils/format";

// The movement code is loaded after the page, so it never delays the first view.
const loadFeatures = () => import("motion/react").then((module) => module.domMax);
export const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;

export function MotionProvider({ children }: { children: ReactNode }) {
  return <LazyMotion features={loadFeatures} strict><MotionConfig transition={SPRING} reducedMotion="user">{children}</MotionConfig></LazyMotion>;
}

// Lets a new page settle into place. The content is readable from the first frame.
export function PageEnter({ id, children }: { id: string; children: ReactNode }) {
  return <m.div key={id} initial={{ y: 10 }} animate={{ y: 0 }}>{children}</m.div>;
}

// Counts up to a number once it appears or changes.
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  useEffect(() => {
    const [element, from, start] = [ref.current, shown.current, performance.now()];
    const isCalm = document.documentElement.dataset.motion === "calm" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    shown.current = value;
    if (!element || isCalm || from === value) return;
    let frame = 0;
    const step = (now: number): void => {
      const share = Math.min(1, (now - start) / 600);
      element.textContent = formatNumber(Math.round(from + (value - from) * (1 - (1 - share) ** 3)));
      if (share < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(frame); element.textContent = formatNumber(value); };
  }, [value]);
  return <span ref={ref}>{formatNumber(value)}</span>;
}
