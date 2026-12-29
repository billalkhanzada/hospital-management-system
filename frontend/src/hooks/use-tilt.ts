import type { PointerEvent } from "react";

// Leans a card a few degrees towards the mouse. CSS does the movement, and touch screens stay still.
export const useTilt = () => ({
  onPointerMove: (event: PointerEvent<HTMLElement>): void => {
    if (event.pointerType !== "mouse" || document.documentElement.dataset.motion === "calm") return;
    const { currentTarget: card, clientX, clientY } = event;
    const box = card.getBoundingClientRect();
    card.style.setProperty("--lean-x", `${(0.5 - (clientY - box.top) / box.height) * 7}deg`);
    card.style.setProperty("--lean-y", `${((clientX - box.left) / box.width - 0.5) * 7}deg`);
  },
  onPointerLeave: ({ currentTarget: card }: PointerEvent<HTMLElement>): void => {
    card.style.removeProperty("--lean-x");
    card.style.removeProperty("--lean-y");
  },
});
