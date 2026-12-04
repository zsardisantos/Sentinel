"use client";

import { sampleProject, type Stage } from "@/app/data/builder-project";
import type { StageRecord } from "@/app/hooks/use-project-workspace";
import { formatCve, formatDateTime } from "@/app/utils/format";
import { distanceFromPlot, formatDistance } from "@/app/data/evidence-checks";
import { itemFlags, itemLabel, reviewKeys } from "@/app/components/owner/review-helpers";
import { AlertIcon, BackIcon, BankIcon, CheckIcon } from "@/app/components/icons";

type Props = { stage: Stage; record: StageRecord; onBack: () => void };

// Describes the photos and the decision. Deliberately not a payment instruction: only the bank moves money.
export default function BankReport({ stage, record, onBack }: Props) {
  const review = record.reviews.findLast((item) => item.outcome === "approved");
  if (!review) return null;
  const keys = reviewKeys(stage, record);
  const accepted = stage.checklist.filter((item) => review.items[item.id]?.decision === "accepted").length;
  const released = record.history.findLast((event) => event.status === "released");
  const amount = formatCve(stage.amountMinor, "en");

  return <section className="card" aria-labelledby="report-title">
    <button className="back" onClick={onBack}><BackIcon /> Back</button>
    <p className="card-kicker">Stage report · {stage.number}. {stage.title.en}</p>
    <h1 id="report-title" className="card-title">{accepted} of {stage.checklist.length} photos accepted</h1>
    <p className="card-lead">{review.by === "deemed"
      ? `Approved automatically on ${formatDateTime(review.at, "en")}: no answer within 7 days and no warnings, as agreed.`
      : `Approved by ${review.reviewer} on ${formatDateTime(review.at, "en")}.`}</p>
    <p className="note note-good"><BankIcon />{released
      ? `Paid by the bank on ${formatDateTime(released.at, "en")}: ${amount} to ${sampleProject.builder.name}.`
      : `The bank releases ${amount} to ${sampleProject.builder.name} under your agreement.`}</p>

    <ul className="summary-list">
      {keys.map((key) => {
        const evidence = record.evidence[key];
        const distance = evidence ? distanceFromPlot(evidence, sampleProject.plot) : null;
        const flags = itemFlags(stage, record, key);
        const note = review.items[key]?.note;
        return <li key={key} className="is-done">
          <span className="summary-icon"><CheckIcon /></span>
          <span>
            <strong>{itemLabel(stage, key)}</strong>
            {evidence && <span className="muted small block">{formatDateTime(evidence.capturedAt, "en")}{distance !== null && ` · ${formatDistance(distance)} from plot`}</span>}
            {flags.map((flag) => <span key={flag.code} className="text-warn small block"><AlertIcon />{flag.detail}</span>)}
            {note && <span className="small block">“{note}”</span>}
          </span>
        </li>;
      })}
    </ul>
    <p className="muted small">This report describes the photos and the decision. It is not a payment instruction; only the bank moves money.</p>
  </section>;
}
