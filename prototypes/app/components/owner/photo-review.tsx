"use client";

import { useState } from "react";
import { sampleProject, type Stage } from "@/app/data/builder-project";
import { distanceFromPlot, formatDistance, type Flag } from "@/app/data/evidence-checks";
import { addComment, recordReview, type Actor, type ItemEvidence, type ItemReview, type ProjectEvent, type StageRecord } from "@/app/hooks/use-project-workspace";
import { formatCve, formatDateTime } from "@/app/utils/format";
import { itemFlags, itemHint, itemLabel, reviewKeys } from "@/app/components/owner/review-helpers";
import { AlertIcon, BackIcon, ChatIcon, CheckIcon, HandIcon, ThumbUpIcon } from "@/app/components/icons";

type Props = { stage: Stage; record: StageRecord; events: ProjectEvent[]; actor: Actor; onExit: () => void };

const firstName = sampleProject.client.name.split(" ")[0];

// Turns the automatic checks into short sentences an owner can read at a glance.
function plainChecks(evidence: ItemEvidence | undefined, flags: Flag[]): { ok: boolean; text: string }[] {
  if (!evidence) return [{ ok: false, text: "No photo was sent" }];
  const has = (code: Flag["code"]) => flags.some((flag) => flag.code === code);
  const distance = distanceFromPlot(evidence, sampleProject.plot);
  const checks = [
    distance === null
      ? { ok: false, text: "The phone did not share its location" }
      : has("far_from_plot") ? { ok: false, text: `Taken ${formatDistance(distance)} from your plot` } : { ok: true, text: `Taken at your plot (${formatDistance(distance)} away)` },
    has("outside_window") ? { ok: false, text: "Taken outside this stage's dates" } : { ok: true, text: `Taken ${formatDateTime(evidence.capturedAt, "en")}` },
  ];
  if (has("file_time_mismatch")) checks.push({ ok: false, text: "May be an old photo from the phone's gallery" });
  if (has("duplicate_photo")) checks.push({ ok: false, text: "The same photo was sent for another item" });
  return checks;
}

function Conversation({ stageId, itemKey, events, reply }: { stageId: string; itemKey: string; events: ProjectEvent[]; reply?: string }) {
  const comments = events.filter((event) => event.type === "comment" && event.stageId === stageId && event.itemKey === itemKey);
  if (!reply && !comments.length) return null;
  return <div className="bubbles">
    {reply && <p className="bubble bubble-builder"><strong>{sampleProject.builder.name}:</strong> {reply}</p>}
    {comments.map((comment) => <p key={comment.id} className="bubble"><strong>{comment.actor.name}:</strong> {comment.text}</p>)}
  </div>;
}

export default function PhotoReview({ stage, record, events, actor, onExit }: Props) {
  const keys = reviewKeys(stage, record);
  const isOwner = actor.role === "owner";
  const [step, setStep] = useState(0);
  const [items, setItems] = useState<Record<string, ItemReview>>(() => Object.fromEntries(keys.map((key) => [key, { decision: "unassessed", note: "" }])));
  const [asking, setAsking] = useState<null | "fix" | "override">(null); // which question the owner is answering
  const [text, setText] = useState("");
  const [problems, setProblems] = useState<string[]>([]);

  function goTo(index: number) {
    setStep(index);
    setAsking(null);
    setText("");
    setProblems([]);
    window.scrollTo({ top: 0 });
  }

  const key = keys[step];
  const evidence = key ? record.evidence[key] : undefined;
  const flags = key ? itemFlags(stage, record, key) : [];

  function decide(decision: ItemReview["decision"], note: string) {
    setItems({ ...items, [key]: { decision, note } });
    goTo(step + 1);
  }

  // ---------- Summary after the last photo ----------
  if (step >= keys.length) {
    if (!isOwner) {
      return <section className="card card-center">
        <span className="big-icon tone-done"><CheckIcon /></span>
        <h1 className="card-title">Thanks</h1>
        <p className="card-lead">{firstName} will see your comments before deciding.</p>
        <button className="btn btn-primary" onClick={onExit}>Done</button>
      </section>;
    }
    const fixes = keys.filter((itemKey) => items[itemKey].decision === "needs_rework").length;
    function send() {
      const result = recordReview(stage.id, fixes ? "rework_requested" : "approved", items, actor);
      setProblems(result);
      if (!result.length) onExit();
    }
    return <section className="card">
      <button className="back" onClick={() => goTo(keys.length - 1)}><BackIcon /> Back</button>
      <h1 className="card-title">Your answers</h1>
      <ul className="summary-list">
        {keys.map((itemKey, index) => {
          const decision = items[itemKey].decision;
          return <li key={itemKey} className={decision === "needs_rework" ? "is-warn" : decision === "accepted" ? "is-done" : ""}>
            <span className="summary-icon">{decision === "needs_rework" ? <HandIcon /> : decision === "accepted" ? <CheckIcon /> : "?"}</span>
            <span><strong>{itemLabel(stage, itemKey)}</strong>{items[itemKey].note && <span className="muted block">“{items[itemKey].note}”</span>}</span>
            <button className="link-button" onClick={() => goTo(index)}>Change</button>
          </li>;
        })}
      </ul>
      {problems.length > 0 && <ul className="problems" role="alert">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
      <button className="btn btn-primary btn-block" onClick={send}>
        {fixes ? `Ask the builder to fix ${fixes} ${fixes === 1 ? "photo" : "photos"}` : "Approve this stage"}
      </button>
      <p className="muted small center">{fixes ? "The builder sees your reasons and sends new photos." : `The bank then releases ${formatCve(stage.amountMinor, "en")} to ${sampleProject.builder.name}.`}</p>
    </section>;
  }

  // ---------- One photo ----------
  return <section className="card" aria-labelledby="photo-title">
    <div className="review-top">
      <button className="back" onClick={step === 0 ? onExit : () => goTo(step - 1)}><BackIcon /> Back</button>
      <span className="muted small">Photo {step + 1} of {keys.length}</span>
    </div>
    <div className="dots" aria-hidden="true">{keys.map((itemKey, index) => <span key={itemKey} className={index <= step ? "on" : ""} />)}</div>

    {/* eslint-disable-next-line @next/next/no-img-element */}
    {evidence ? <img className="review-photo" src={evidence.photo} alt={itemLabel(stage, key)} /> : <div className="review-photo review-empty">No photo</div>}

    <h1 id="photo-title" className="card-title">{itemLabel(stage, key)}</h1>
    <p className="look-for"><strong>Look for:</strong> {itemHint(stage, key)}</p>
    <ul className="checks">
      {plainChecks(evidence, flags).map((check) => <li key={check.text} className={check.ok ? "text-good" : "text-warn"}>{check.ok ? <CheckIcon /> : <AlertIcon />}{check.text}</li>)}
    </ul>
    {evidence?.note && <p className="bubble bubble-builder"><strong>{sampleProject.builder.name}:</strong> {evidence.note}</p>}
    <Conversation stageId={stage.id} itemKey={key} events={events} reply={record.replies[key]} />

    {!isOwner && <form className="stack" onSubmit={(event) => { event.preventDefault(); if (!addComment(stage.id, key, text, actor).length) setText(""); }}>
      <label className="label" htmlFor="advice"><ChatIcon /> Your advice for {firstName}</label>
      <textarea id="advice" className="input" rows={2} maxLength={500} value={text} onChange={(event) => setText(event.target.value)} />
      <div className="actions">
        <button type="submit" className="btn btn-secondary" disabled={!text.trim()}>Post comment</button>
        <button type="button" className="btn btn-primary" onClick={() => goTo(step + 1)}>Next photo</button>
      </div>
    </form>}

    {isOwner && (asking
      ? <div className="stack">
          <label className="label" htmlFor="answer">{asking === "fix" ? "What should the builder fix?" : "This photo has a warning. Why is it OK?"}</label>
          <textarea id="answer" className="input" rows={3} maxLength={500} value={text} autoFocus onChange={(event) => setText(event.target.value)}
            placeholder={asking === "fix" ? "E.g. I can't see the rebar. Please take a closer photo." : "E.g. My cousin visited. It is our plot."} />
          <div className="actions">
            <button className="btn btn-secondary" onClick={() => setAsking(null)}>Cancel</button>
            <button className="btn btn-primary" disabled={!text.trim()} onClick={() => decide(asking === "fix" ? "needs_rework" : "accepted", text.trim())}>Save</button>
          </div>
        </div>
      : <div className="actions actions-big">
          <button className="btn btn-warn" onClick={() => setAsking("fix")}><HandIcon /> Needs fixing</button>
          <button className="btn btn-primary" onClick={() => flags.length ? setAsking("override") : decide("accepted", "")}><ThumbUpIcon /> Looks good</button>
        </div>)}
  </section>;
}
