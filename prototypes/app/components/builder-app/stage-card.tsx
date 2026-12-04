"use client";

import { useState } from "react";
import { sampleProject, type Lang } from "@/app/data/builder-project";
import type { BuilderStrings } from "@/app/data/builder-strings";
import { responseDeadline } from "@/app/data/deadlines";
import { invoiceKey, latestReview, submitStage, type StageRecord } from "@/app/hooks/use-project-workspace";
import { useNow } from "@/app/hooks/use-now";
import { formatCve, formatDateTime } from "@/app/utils/format";
import { AlertIcon, BankIcon, CheckIcon, ClockIcon } from "@/app/components/icons";
import PhotoRow from "@/app/components/builder-app/photo-row";

type Props = { record: StageRecord; storageFull: boolean; lang: Lang; t: BuilderStrings };

// The demo has one active stage. A real app would pick the earliest stage the builder holds.
const stage = sampleProject.stages[0];
const firstName = sampleProject.client.name.split(" ")[0];

// Photo checklist: shown while the builder holds the stage (first time, or after a rework request).
function CaptureCard({ record, storageFull, lang, t }: Props) {
  const [replies, setReplies] = useState<Record<string, string>>({});
  const requiredIds = stage.checklist.map((item) => item.id);
  const missing = requiredIds.filter((id) => !record.evidence[id]).length;
  const review = record.status === "rework_requested" ? latestReview(record) : undefined;
  const reworkKeys = review ? Object.keys(review.items).filter((key) => review.items[key].decision === "needs_rework") : [];

  function reworkFor(key: string) {
    if (!review || !reworkKeys.includes(key)) return undefined;
    const evidence = record.evidence[key];
    return {
      reason: review.items[key].note,
      redone: Boolean(evidence && evidence.capturedAt > review.at),
      reply: replies[key] ?? "",
      onReply: (text: string) => setReplies({ ...replies, [key]: text }),
    };
  }

  return <section className="card" aria-labelledby="stage-title">
    <p className="card-kicker">{t.capture.stage(stage.number)} · {stage.title[lang]}</p>
    {review
      ? <h1 id="stage-title" className="card-title text-warn-strong">{t.capture.reworkTitle(firstName, reworkKeys.length)}</h1>
      : <h1 id="stage-title" className="card-title">{t.capture.task(requiredIds.length)}</h1>}
    <div className="dots" aria-hidden="true">{requiredIds.map((id) => <span key={id} className={record.evidence[id] ? "on" : ""} />)}</div>
    {!review && <p className="muted">{t.capture.tip}</p>}
    {storageFull && <p className="text-warn" role="alert">{t.capture.storageFull}</p>}

    <ol className="photo-list">
      {stage.checklist.map((item) => <PhotoRow key={item.id} stageId={stage.id} itemKey={item.id} title={item.label[lang]} hint={item.hint[lang]} evidence={record.evidence[item.id]} rework={reworkFor(item.id)} lang={lang} t={t} />)}
      <PhotoRow stageId={stage.id} itemKey={invoiceKey} title={t.capture.invoice} hint={t.capture.invoiceHint} evidence={record.evidence[invoiceKey]} optional rework={reworkFor(invoiceKey)} lang={lang} t={t} />
    </ol>

    <div className="sticky-action">
      <button className="btn btn-primary btn-block" disabled={missing > 0} onClick={() => { submitStage(stage.id, requiredIds, replies); setReplies({}); window.scrollTo({ top: 0 }); }}>
        {missing > 0 ? t.capture.missing(missing) : review ? t.capture.resend : t.capture.send(requiredIds.length)}
      </button>
    </div>
  </section>;
}

export default function StageCard(props: Props) {
  const { record, lang, t } = props;
  const now = useNow();
  if (record.status === "funded" || record.status === "rework_requested") return <CaptureCard {...props} />;

  const amount = formatCve(stage.amountMinor, lang);
  if (record.status === "approved" || record.status === "released") {
    return <section className="card card-center">
      <span className="big-icon tone-done">{record.status === "released" ? <BankIcon /> : <CheckIcon />}</span>
      <p className="card-kicker">{t.capture.stage(stage.number)} · {stage.title[lang]}</p>
      <h1 className="card-title">{record.status === "released" ? t.released.title(amount) : t.approved.title}</h1>
      <p className="card-lead">{record.status === "released" ? t.released.body : t.approved.body(amount)}</p>
    </section>;
  }

  // Waiting for the owner.
  const deadline = responseDeadline(record);
  const overdue = deadline !== null && now > 0 && now >= deadline;
  const photos = stage.checklist.map((item) => record.evidence[item.id]).filter(Boolean);
  return <section className="card card-center">
    <span className={`big-icon ${overdue ? "tone-warn" : "tone-active"}`}>{overdue ? <AlertIcon /> : <ClockIcon />}</span>
    <p className="card-kicker">{t.capture.stage(stage.number)} · {stage.title[lang]}</p>
    <h1 className="card-title">{t.waiting.title}</h1>
    {deadline !== null && <p className="card-lead">{overdue ? t.waiting.overdue(firstName) : t.waiting.until(firstName, formatDateTime(new Date(deadline).toISOString(), lang))}</p>}
    {!overdue && <p className="muted">{t.waiting.auto}</p>}
    <div className="thumb-strip">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photos.map((evidence) => evidence && <img key={evidence.capturedAt} src={evidence.photo} alt="" />)}
    </div>
  </section>;
}
