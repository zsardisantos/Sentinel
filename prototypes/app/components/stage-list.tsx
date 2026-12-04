import { sampleProject, type Lang } from "@/app/data/builder-project";
import type { StageStatus } from "@/app/data/stage-status";
import { formatCve, formatDate } from "@/app/utils/format";
import { CheckIcon } from "@/app/components/icons";

export type Tone = "neutral" | "active" | "warn" | "done";

// One color per meaning, the same on every screen: grey waiting, blue in progress, amber needs action, green done.
export function statusTone(status: StageStatus): Tone {
  if (status === "approved" || status === "released") return "done";
  if (status === "rework_requested") return "warn";
  if (status === "scheduled") return "neutral";
  return "active";
}

type Props = {
  lang: Lang;
  // Without statuses the list shows target dates (used on the offer, before work starts).
  statuses?: Record<string, { status: StageStatus; label: string }>;
};

export default function StageList({ lang, statuses }: Props) {
  return <ol className="stage-list">
    {sampleProject.stages.map((stage) => {
      const entry = statuses?.[stage.id];
      const tone = entry ? statusTone(entry.status) : "neutral";
      return <li key={stage.id} className={`tone-${tone}`}>
        <span className="stage-dot" aria-hidden="true">{tone === "done" ? <CheckIcon /> : stage.number}</span>
        <span className="stage-name">
          <strong>{stage.title[lang]}</strong>
          {entry ? <span className={`pill tone-${tone}`}>{entry.label}</span> : <span className="muted">{formatDate(stage.targetDate, lang)}</span>}
        </span>
        <span className="stage-amount">{formatCve(stage.amountMinor, lang)}</span>
      </li>;
    })}
  </ol>;
}
