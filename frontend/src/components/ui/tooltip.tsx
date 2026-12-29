"use client";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";

type Side = "start" | "end" | "above";
const GAP = 12;

// Places the label next to its icon in the window, so a scrolling menu cannot cut it off.
const placeBeside = (box: DOMRect, side: Side): CSSProperties => {
  const middle = box.top + box.height / 2;
  if (side === "above") return { bottom: window.innerHeight - box.top + GAP, left: box.left + box.width / 2, translate: "-50% 0" };
  const isRight = (side === "end") === (document.documentElement.dir !== "rtl");
  return { top: middle, translate: "0 -50%", ...(isRight ? { left: box.right + GAP } : { right: document.documentElement.clientWidth - box.left + GAP }) };
};

// Shows a label beside an icon on hover or keyboard focus.
export function Tooltip({ text, side = "end", children }: { text: string; side?: Side; children: ReactNode }) {
  const root = useRef<HTMLSpanElement>(null);
  const [place, setPlace] = useState<CSSProperties>({});
  const update = (): void => { if (root.current) setPlace(placeBeside(root.current.getBoundingClientRect(), side)); };
  return (
    <span ref={root} onPointerEnter={update} onFocus={update} className="group/tip relative block">
      {children}
      <span aria-hidden style={place} className="pointer-events-none fixed z-40 rounded-md bg-tip px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-white opacity-0 shadow-float transition-opacity group-focus-within/tip:opacity-100 group-hover/tip:opacity-100">{text}</span>
    </span>
  );
}
