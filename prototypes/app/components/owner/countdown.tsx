"use client";

import { timeLeft } from "@/app/data/deadlines";
import { useNow } from "@/app/hooks/use-now";
import { ClockIcon } from "@/app/components/icons";

export default function Countdown({ deadline }: { deadline: number }) {
  const now = useNow();
  if (!now) return null;
  const left = timeLeft(deadline, now);
  return <span className={`countdown ${left.overdue ? "text-warn" : ""}`}>
    <ClockIcon />{left.overdue ? "Deadline passed" : left.days > 0 ? `${left.days} ${left.days === 1 ? "day" : "days"} left` : `${left.hours} hours left`}
  </span>;
}
