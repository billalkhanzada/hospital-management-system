"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/utils/cn";

type DropdownProps = { label: string; trigger: ReactNode; triggerClass?: string; align?: "left" | "right"; isUpward?: boolean; children: (close: () => void) => ReactNode };

// A menu that closes on outside click, Escape or choice, with arrow-key movement.
export function Dropdown({ label, trigger, triggerClass, align = "right", isUpward, children }: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    root.current?.querySelector<HTMLElement>("[role^=menuitem]")?.focus();
    const closeOutside = (event: PointerEvent): void => { if (!root.current?.contains(event.target as Node)) setIsOpen(false); };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [isOpen]);

  const close = (): void => { setIsOpen(false); button.current?.focus(); };
  const handleKey = (event: KeyboardEvent): void => {
    if (!isOpen) return;
    if (event.key === "Escape") return close();
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const items = [...(root.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ?? [])];
    const step = event.key === "ArrowDown" ? 1 : -1;
    items[(items.indexOf(document.activeElement as HTMLElement) + step + items.length) % items.length]?.focus();
  };

  return (
    <div ref={root} className="relative" onKeyDown={handleKey}>
      <button ref={button} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)} className={triggerClass}>{trigger}</button>
      {isOpen && (
        <div role="menu" aria-label={label} onClick={() => button.current?.focus()} className={cn("absolute z-30 max-h-80 min-w-56 animate-panel-in overflow-y-auto rounded-panel bg-surface p-1.5 text-ink shadow-float", isUpward ? "bottom-full mb-2" : "top-full mt-2", align === "right" ? "end-0" : "start-0")}>
          {children(() => setIsOpen(false))}
        </div>
      )}
    </div>
  );
}

export const menuItemClass = "flex w-full items-center gap-2.5 rounded-control px-3 py-2 text-start text-sm hover:bg-canvas focus-visible:bg-canvas";
