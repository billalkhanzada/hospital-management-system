"use client";
import { useState, type PointerEvent } from "react";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { formatDay } from "@/utils/format";

export type ChartPoint = { at: string; values: (number | null)[] };
type LineChartProps = { title: string; unit: string; names: string[]; points: ChartPoint[]; min?: number; max?: number };

const BOX = { width: 420, height: 170, left: 36, right: 10, top: 10, bottom: 24 };
const STROKES = ["stroke-chart-1", "stroke-chart-2"];
const FILLS = ["fill-chart-1", "fill-chart-2"];
const DOTS = ["bg-chart-1", "bg-chart-2"];

// Rounds the axis outward so labels are easy to read.
const axis = (values: number[], min?: number, max?: number): number[] => {
  const [low, high] = [min ?? Math.min(...values), max ?? Math.max(...values)];
  const raw = Math.max((high - low) / 3, 0.5);
  const size = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((factor) => factor * size).find((candidate) => candidate >= raw) ?? raw;
  const start = min ?? Math.floor(low / step) * step - (low === high ? step : 0);
  const count = Math.max(1, Math.ceil((high - start) / step - 1e-9));
  return Array.from({ length: count + 1 }, (_, index) => Number((start + index * step).toFixed(2)));
};

// A small chart of values over time, with a pointer reading and a table for everyone.
export function LineChart({ title, unit, names, points, min, max }: LineChartProps) {
  const { say } = useText();
  const [active, setActive] = useState<number | null>(null);
  const ticks = axis(points.flatMap((point) => point.values.filter((value) => value !== null)), min, max);
  const [bottom, top] = [ticks[0] ?? 0, ticks.at(-1) ?? 1];
  const times = points.map((point) => Date.parse(point.at));
  const [start, end] = [times[0] ?? 0, times.at(-1) ?? 1];
  const inner = { width: BOX.width - BOX.left - BOX.right, height: BOX.height - BOX.top - BOX.bottom };
  const x = (index: number): number => BOX.left + (end === start ? 0.5 : ((times[index] ?? start) - start) / (end - start)) * inner.width;
  const y = (value: number): number => BOX.top + (1 - (value - bottom) / (top - bottom || 1)) * inner.height;
  const track = (event: PointerEvent<SVGSVGElement>): void => {
    const box = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - box.left) / box.width) * BOX.width;
    setActive(points.reduce((best, _, index) => (Math.abs(x(index) - position) < Math.abs(x(best) - position) ? index : best), 0));
  };
  const shown = points[active ?? points.length - 1];
  return (
    <figure>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="font-semibold">{say(title)} <span className="text-sm font-normal text-ink-faint">{unit}</span></span>
        {shown && <span className="flex flex-wrap gap-x-3 text-sm text-ink-soft" aria-live="off">{names.map((name, index) => <span key={name} className="inline-flex items-center gap-1.5">{names.length > 1 && <><span className={cn("h-0.5 w-3", DOTS[index])} aria-hidden />{say(name)}</>} <strong className="text-ink">{shown.values[index] ?? "-"}</strong></span>)}<span>{formatDay(shown.at)}</span></span>}
      </figcaption>
      <svg style={{ direction: "ltr" }} viewBox={`0 0 ${BOX.width} ${BOX.height}`} role="img" aria-label={`${say(title)}, ${points.length}`} onPointerMove={track} onPointerLeave={() => setActive(null)} className="mt-1 w-full touch-pan-y">
        {ticks.map((tick) => <g key={tick}><line x1={BOX.left} x2={BOX.width - BOX.right} y1={y(tick)} y2={y(tick)} className="stroke-line" /><text x={BOX.left - 6} y={y(tick) + 4} textAnchor="end" className="fill-ink-faint text-[11px]">{tick}</text></g>)}
        {points.length > 1 && [0, points.length - 1].map((index) => <text key={index} x={x(index)} y={BOX.height - 6} textAnchor={index ? "end" : "start"} className="fill-ink-faint text-[11px]">{formatDay(points[index]?.at ?? "")}</text>)}
        {active !== null && <line x1={x(active)} x2={x(active)} y1={BOX.top} y2={BOX.height - BOX.bottom} className="stroke-line-strong" />}
        {names.map((name, series) => {
          const dots = points.flatMap((point, index) => { const value = point.values[series]; return value === null || value === undefined ? [] : [{ index, value }]; });
          return (
            <g key={name}>
              <polyline points={dots.map((dot) => `${x(dot.index)},${y(dot.value)}`).join(" ")} fill="none" strokeWidth={2} strokeLinejoin="round" className={STROKES[series]} />
              {dots.map((dot) => <circle key={dot.index} cx={x(dot.index)} cy={y(dot.value)} r={dot.index === active ? 5 : 4} strokeWidth={2} className={cn("stroke-surface", FILLS[series])} />)}
            </g>
          );
        })}
      </svg>
      <details className="no-print text-sm">
        <summary className="cursor-pointer text-ink-soft">{say("Show as a table")}</summary>
        <table className="mt-2 w-full text-start"><thead><tr className="text-ink-faint"><th className="py-1 text-start font-medium">{say("Date")}</th>{names.map((name) => <th key={name} className="py-1 text-end font-medium">{say(name)}</th>)}</tr></thead><tbody>{points.map((point) => <tr key={point.at} className="border-t border-line"><td className="py-1">{formatDay(point.at)}</td>{point.values.map((value, index) => <td key={names[index]} className="py-1 text-end tabular-nums">{value ?? "-"}</td>)}</tr>)}</tbody></table>
      </details>
    </figure>
  );
}
