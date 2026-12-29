import { cn } from "@/utils/cn";
import type { Preferences } from "../options";

const Line = ({ className }: { className: string }) => <span className={cn("block rounded-full", className)} />;
const PAGE = { light: ["bg-[#f2f5f6]", "bg-white", "bg-[#c5d0d5]"], dark: ["bg-[#0c161c]", "bg-[#1c2d37]", "bg-[#42575f]"] } as const;

type FrameProps = { menu: Preferences["menu"]; header: Preferences["header"]; isDark?: boolean; className?: string };

// A tiny drawing of the app with the menu and the bar in their places.
export function FramePicture({ menu, header, isDark = false, className }: FrameProps) {
  const [page, card, line] = PAGE[isDark ? "dark" : "light"];
  const isRow = menu === "top" || menu === "bottom";
  const menuBlock = (
    <span className={cn("flex shrink-0 gap-1 rounded-[4px] bg-menu p-1", isRow ? "items-center" : "w-1/4 flex-col", menu === "bottom" && "mx-auto", (menu === "end" || menu === "bottom") && "order-last")}>
      <Line className="size-1.5 bg-now" />{[0, 1, 2, 3].map((item) => <Line key={item} className={cn("bg-menu-ink/45", menu !== "bottom" && "h-1", menu === "top" ? "w-3" : menu === "bottom" ? "size-1.5" : "w-full")} />)}
    </span>
  );
  return (
    <span aria-hidden className={cn("flex aspect-[8/5] w-full gap-1 p-1.5", isRow && "flex-col", page, className)}>
      {menuBlock}
      <span className="flex min-w-0 grow flex-col gap-1">
        <span className={cn("flex justify-between", header === "bottom" && "order-last")}><Line className={cn("h-1.5 w-1/3", line)} /><Line className="size-1.5 bg-brand" /></span>
        <span className={cn("flex grow flex-col gap-1 rounded-[4px] p-1", card)}><Line className={cn("h-1 w-2/3", line)} /><Line className={cn("h-1 w-1/2", line)} /></span>
      </span>
    </span>
  );
}

export function ThemePicture({ theme }: { theme: Preferences["theme"] }) {
  if (theme !== "auto") return <FramePicture menu="start" header="top" isDark={theme === "dark"} />;
  return (
    <span className="relative block">
      <FramePicture menu="start" header="top" />
      <span className="absolute inset-0 block [clip-path:polygon(60%_0,100%_0,100%_100%,40%_100%)]"><FramePicture menu="start" header="top" isDark /></span>
    </span>
  );
}
