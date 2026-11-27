// Deemed acceptance: after each submission the owner has a fixed time to respond.
// Pure functions with `now` passed in, so tests can pretend any time they like.
// Only type imports here, so `node --test` can run this file without Next.js.
import type { StageRecord } from "../hooks/use-project-workspace";

export const responseDays = 7;
const dayMs = 24 * 60 * 60 * 1000;

// Deadline (ms since 1970) for the current submission, or null when no response is pending.
export function responseDeadline(record: Pick<StageRecord, "status" | "history">): number | null {
  if (record.status !== "under_review") return null;
  const entered = record.history.findLast((event) => event.status === "under_review");
  return entered ? Date.parse(entered.at) + responseDays * dayMs : null;
}

export function timeLeft(deadline: number, now: number): { overdue: boolean; days: number; hours: number } {
  const ms = deadline - now;
  if (ms <= 0) return { overdue: true, days: 0, hours: 0 };
  return { overdue: false, days: Math.floor(ms / dayMs), hours: Math.floor((ms % dayMs) / (60 * 60 * 1000)) };
}

export const simulatedWeekMs = responseDays * dayMs + 60_000;
