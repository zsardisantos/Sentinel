"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { sampleProject } from "@/app/data/builder-project";
import { responseDeadline } from "@/app/data/deadlines";
import { latestReview, ownerActor, useProjectWorkspace, type Actor, type StageRecord } from "@/app/hooks/use-project-workspace";
import { formatCve } from "@/app/utils/format";
import PhotoReview from "@/app/components/owner/photo-review";
import BankReport from "@/app/components/owner/bank-report";
import Advisors from "@/app/components/owner/advisors";
import Countdown from "@/app/components/owner/countdown";
import DemoBar from "@/app/components/owner/demo-bar";
import { ownerStatusLabels } from "@/app/components/owner/owner-labels";
import StageList from "@/app/components/stage-list";
import ActivityLog from "@/app/components/activity-log";
import { BankIcon, CameraIcon, CheckIcon, ClockIcon, HomeIcon } from "@/app/components/icons";

const stage = sampleProject.stages[0]; // the demo has one active stage
const builder = sampleProject.builder.name;

// The one card at the top: what is happening, and the single thing to do about it.
function NowCard({ record, offerAccepted, actor, onOpen }: { record: StageRecord; offerAccepted: boolean; actor: Actor; onOpen: () => void }) {
  const title = `Stage ${stage.number}: ${stage.title.en}`;
  if (!offerAccepted) return <section className="card card-center"><span className="big-icon tone-neutral"><ClockIcon /></span><h2 className="card-title">Waiting for {builder} to accept the job</h2></section>;

  if (record.status === "under_review") {
    const deadline = responseDeadline(record);
    const count = stage.checklist.filter((item) => record.evidence[item.id]).length;
    return <section className="card card-center card-attention">
      <span className="big-icon tone-active"><CameraIcon /></span>
      <p className="card-kicker">{title} · from {builder}</p>
      <h2 className="card-title">{count} new photos to check</h2>
      {deadline !== null && <Countdown deadline={deadline} />}
      <button className="btn btn-primary btn-block" onClick={onOpen}>{actor.role === "owner" ? "Check photos" : "See photos and comment"}</button>
    </section>;
  }
  if (record.status === "rework_requested") {
    const fixes = Object.values(latestReview(record)?.items ?? {}).filter((item) => item.decision === "needs_rework").length;
    return <section className="card card-center"><span className="big-icon tone-warn"><ClockIcon /></span><p className="card-kicker">{title}</p><h2 className="card-title">Waiting for {builder} to redo {fixes} {fixes === 1 ? "photo" : "photos"}</h2></section>;
  }
  if (record.status === "approved" || record.status === "released") {
    const paid = record.status === "released";
    return <section className="card card-center">
      <span className="big-icon tone-done">{paid ? <BankIcon /> : <CheckIcon />}</span>
      <p className="card-kicker">{title}</p>
      <h2 className="card-title">{paid ? "Paid" : "Approved"}</h2>
      <p className="card-lead">{paid ? `The bank paid ${formatCve(stage.amountMinor, "en")} to ${builder}.` : `The bank will pay ${formatCve(stage.amountMinor, "en")} to ${builder}.`}</p>
      <button className="btn btn-secondary" onClick={onOpen}>See report</button>
    </section>;
  }
  return <section className="card card-center"><span className="big-icon tone-active"><HomeIcon /></span><p className="card-kicker">{title}</p><h2 className="card-title">{builder} is working</h2><p className="card-lead">You will get photos to check here.</p></section>;
}

export default function OwnerApp() {
  const { workspace } = useProjectWorkspace();
  // Demo stand-in for sign-in. A real app knows who is looking from the login, and the store
  // would get the actor from the server session, never from a dropdown.
  const [viewerId, setViewerId] = useState("owner");
  const advisor = workspace.advisors.find((item) => item.id === viewerId);
  const actor: Actor = advisor ? { role: "advisor", name: advisor.name } : ownerActor;

  // The open stage lives in the URL (?stage=stage-1), so the phone's back button works.
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const open = searchParams.get("stage") === stage.id;
  const record = workspace.stages[stage.id];

  function go(toStage: boolean) {
    router.push(toStage ? `${pathname}?stage=${stage.id}` : pathname);
    window.scrollTo({ top: 0 });
  }

  const statuses = Object.fromEntries(sampleProject.stages.map((item) => {
    const status = workspace.stages[item.id].status;
    return [item.id, { status, label: ownerStatusLabels[status] }];
  }));

  let body;
  if (open && record.status === "under_review") {
    // Keyed by history length: a resubmission starts a fresh review.
    body = <PhotoReview key={`${record.history.length}-${viewerId}`} stage={stage} record={record} events={workspace.events} actor={actor} onExit={() => go(false)} />;
  } else if (open && (record.status === "approved" || record.status === "released")) {
    body = <BankReport stage={stage} record={record} onBack={() => go(false)} />;
  } else {
    body = <>
      <NowCard record={record} offerAccepted={workspace.offer === "accepted"} actor={actor} onOpen={() => go(true)} />
      <section className="section">
        <h2 className="section-title">Stages</h2>
        <StageList lang="en" statuses={statuses} />
      </section>
      <Advisors advisors={workspace.advisors} actor={actor} />
      <details className="fold">
        <summary>Activity</summary>
        <ActivityLog events={workspace.events} lang="en" simulatedLabel="(simulated)" />
      </details>
    </>;
  }

  return <main className="app">
    <DemoBar workspace={workspace} viewerId={viewerId} onViewer={setViewerId} />
    {!open && <div className="page-head">
      <p className="card-kicker">{sampleProject.home.en} · {builder}</p>
      <h1>Your home in Palmarejo</h1>
      {advisor && <p className="muted">You are helping {sampleProject.client.name}.</p>}
    </div>}
    {body}
  </main>;
}
