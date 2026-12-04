"use client";

import { useState, type ChangeEvent } from "react";
import { sampleProject, type Lang } from "@/app/data/builder-project";
import type { BuilderStrings } from "@/app/data/builder-strings";
import { distanceFromPlot, formatDistance, maxDistanceM } from "@/app/data/evidence-checks";
import { patchEvidence, saveEvidence, type ItemEvidence } from "@/app/hooks/use-project-workspace";
import { nowIso } from "@/app/utils/clock";
import { readLocation } from "@/app/utils/geo";
import { downscalePhoto } from "@/app/utils/photo";
import { AlertIcon, CameraIcon, CheckIcon } from "@/app/components/icons";

const firstName = sampleProject.client.name.split(" ")[0];

type Props = {
  stageId: string;
  itemKey: string;
  title: string;
  hint: string;
  evidence: ItemEvidence | undefined;
  optional?: boolean;
  rework?: { reason: string; redone: boolean; reply: string; onReply: (text: string) => void };
  lang: Lang;
  t: BuilderStrings;
};

// Tell the builder right away whether the photo will pass the location check, before sending.
function LocationStatus({ evidence, t }: { evidence: ItemEvidence; t: BuilderStrings }) {
  if (evidence.location.status === "pending") return <span className="muted">{t.capture.locating}</span>;
  const distance = distanceFromPlot(evidence, sampleProject.plot);
  if (distance === null) return <span className="text-warn"><AlertIcon />{t.capture.noLocation}</span>;
  if (distance > maxDistanceM) return <span className="text-warn"><AlertIcon />{t.capture.farAway(formatDistance(distance))}</span>;
  return <span className="text-good"><CheckIcon />{t.capture.onSite}</span>;
}

export default function PhotoRow({ stageId, itemKey, title, hint, evidence, optional, rework, t }: Props) {
  const [preparing, setPreparing] = useState(false);
  const [failed, setFailed] = useState(false);
  const inputId = `${stageId}-${itemKey}-photo`;

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // lets the same file be chosen again after a retake
    if (!file) return;
    const capturedAt = nowIso();
    setPreparing(true);
    setFailed(false);
    // Ask for location now so it runs while the photo is being shrunk.
    const locationRequest = readLocation();
    try {
      const photo = await downscalePhoto(file);
      saveEvidence(stageId, itemKey, { photo, capturedAt, fileModifiedAt: new Date(file.lastModified).toISOString(), location: { status: "pending" }, note: "" });
    } catch {
      setFailed(true);
      return;
    } finally {
      setPreparing(false);
    }
    patchEvidence(stageId, itemKey, capturedAt, { location: await locationRequest });
  }

  // Once the builder retakes a photo after the request, the row turns back to done; the reason stays visible.
  const needsRedo = Boolean(rework && !rework.redone);
  // A photo far from the plot, or without location, gets the same amber look, so the builder can fix it before sending.
  const distance = evidence ? distanceFromPlot(evidence, sampleProject.plot) : null;
  const locationProblem = Boolean(evidence && evidence.location.status !== "pending" && (distance === null || distance > maxDistanceM));
  const warn = needsRedo || locationProblem;
  return <li className={`photo-row ${evidence && !warn ? "is-done" : ""} ${warn ? "is-warn" : ""}`}>
    {/* The whole row is one big button that opens the camera. */}
    <label htmlFor={inputId} className="photo-tap" aria-busy={preparing}>
      <span className="photo-thumb">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {evidence ? <img src={evidence.photo} alt="" /> : <CameraIcon />}
        {evidence && !needsRedo && <span className={`photo-badge ${locationProblem ? "badge-warn" : ""}`}>{locationProblem ? <AlertIcon /> : <CheckIcon />}</span>}
      </span>
      <span className="photo-text">
        <strong>{title}</strong>
        {optional && <span className="pill">{t.capture.optional}</span>}
        {preparing ? <span className="muted">{t.capture.preparing}</span> : evidence && !needsRedo ? <LocationStatus evidence={evidence} t={t} /> : <span className="muted">{hint}</span>}
      </span>
      <span className="photo-action">{evidence ? t.capture.retake : <><CameraIcon /><span className="sr-only">{t.capture.take}</span></>}</span>
    </label>
    <input id={inputId} className="sr-only" type="file" accept="image/*" capture="environment" disabled={preparing} onChange={handleFile} />
    {failed && <p className="text-warn small" role="alert">{t.capture.photoError}</p>}
    {rework && <div className="photo-rework">
      <p><span className="muted small block">{firstName}:</span>“{rework.reason}”</p>
      <label><span className="small muted">{t.capture.reply}</span>
        <textarea className="input" rows={2} maxLength={500} value={rework.reply} placeholder={t.capture.replyPlaceholder} onChange={(event) => rework.onReply(event.target.value)} />
      </label>
    </div>}
  </li>;
}
