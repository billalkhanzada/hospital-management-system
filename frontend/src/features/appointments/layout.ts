import { localMinutes } from "@/utils/format";
import type { Appointment } from "./types";

export type Placed = { item: Appointment; start: number; end: number; lane: number; lanes: number };

const startOf = (item: Appointment): number => localMinutes(item.startsAt, item.location.timezone);
export const lengthOf = (item: Appointment): number => (Date.parse(item.endsAt) - Date.parse(item.startsAt)) / 60_000;

// Finds the first and last full hour to draw, never less than 9:00 to 17:00.
export const hourRange = (items: Appointment[]): [number, number] => [
  Math.floor(Math.min(540, ...items.map(startOf)) / 60) * 60,
  Math.min(1440, Math.ceil(Math.max(1020, ...items.map((item) => startOf(item) + lengthOf(item))) / 60) * 60),
];

// Puts overlapping appointments side by side.
export const placeInLanes = (items: Appointment[]): Placed[] => {
  const sorted = items.map((item) => ({ item, start: startOf(item), end: startOf(item) + lengthOf(item) })).sort((a, b) => a.start - b.start);
  const placed: Placed[] = [];
  let group: Placed[] = [];
  let groupEnd = 0;
  const closeGroup = (): void => { const lanes = Math.max(0, ...group.map((entry) => entry.lane)) + 1; group.forEach((entry) => { entry.lanes = lanes; }); };
  for (const entry of sorted) {
    if (entry.start >= groupEnd) { closeGroup(); group = []; }
    let lane = 0;
    while (group.some((other) => other.lane === lane && other.end > entry.start)) lane += 1;
    const next = { ...entry, lane, lanes: 1 };
    group.push(next);
    placed.push(next);
    groupEnd = Math.max(groupEnd, entry.end);
  }
  closeGroup();
  return placed;
};
