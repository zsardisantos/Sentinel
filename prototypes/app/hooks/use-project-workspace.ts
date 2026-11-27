"use client";

import { useSyncExternalStore } from "react";
import { sampleProject, type Lang } from "@/app/data/builder-project";
import { assertStageTransition, isStageStatus, type StageStatus } from "@/app/data/stage-status";
import type { GeoReading } from "@/app/utils/geo";
import { newId, nowIso } from "@/app/utils/clock";
import { flagsForItem, itemsWithWarnings } from "@/app/data/evidence-checks";
import { responseDeadline } from "@/app/data/deadlines";

// Demo-only shared state for one project. /builder and /owner read and write it in the same browser.
// A real version keeps this in Postgres behind a server with sign-in, and photos in file storage.

export type ItemEvidence = {
  photo: string; // downscaled JPEG data URL
  capturedAt: string; // when the photo was chosen on this device (device clock, can be wrong)
  fileModifiedAt: string; // the file's own timestamp; for a camera capture it is close to capturedAt
  location: GeoReading;
  note: string;
};

export type StageEvent = { status: StageStatus; at: string };

export type ItemDecision = "accepted" | "needs_rework" | "unassessed";
export type ItemReview = { decision: ItemDecision; note: string };

// One decision on one submission. Appended, never edited, so the history of who decided what stays intact.
export type StageReview = {
  outcome: "approved" | "rework_requested";
  by: "owner" | "deemed"; // deemed = approved automatically because the owner did not respond in time
  reviewer: string;
  at: string;
  items: Record<string, ItemReview>;
};

export type StageRecord = {
  status: StageStatus;
  history: StageEvent[]; // the stage's status changes, for the state machine
  evidence: Record<string, ItemEvidence>; // key = checklist item id, or "invoice"
  reviews: StageReview[];
  replies: Record<string, string>; // builder's answers to the last rework reasons, sent with the resubmission
};

// Who did something. A real system takes this from the signed-in user, never from the screen.
export type Actor = { role: "builder" | "owner" | "advisor" | "bank" | "system"; name: string };

export const eventTypes = [
  "stage_funded", "offer_accepted", "offer_declined", "offer_reopened", "stage_submitted", "rework_requested",
  "approved", "deemed_approved", "deadline_passed_with_warnings", "advisor_invited", "comment", "released",
] as const;
export type ProjectEventType = (typeof eventTypes)[number];

// The activity log. Stored as data (type plus details), turned into a sentence only when shown,
// so the builder reads it in Portuguese and the owner in English.
export type ProjectEvent = {
  id: string;
  at: string;
  actor: Actor;
  type: ProjectEventType;
  stageId?: string;
  itemKey?: string;
  text?: string;
  count?: number;
  simulated?: boolean;
};

export type Advisor = { id: string; name: string; relationship: string };

export type ProjectWorkspace = {
  lang: Lang;
  offer: "pending" | "accepted" | "declined";
  stages: Record<string, StageRecord>;
  advisors: Advisor[];
  events: ProjectEvent[];
};

type Snapshot = {
  workspace: ProjectWorkspace;
  status: "empty" | "saved" | "unavailable";
};

export const invoiceKey = "invoice";
const storageKey = "sentinel-builder-workspace-v1"; // name kept so data saved by earlier versions still loads

export const ownerActor: Actor = { role: "owner", name: sampleProject.client.name };
export const builderActor: Actor = { role: "builder", name: sampleProject.builder.name };
const bankActor: Actor = { role: "bank", name: "Partner bank (simulated)" };
const systemActor: Actor = { role: "system", name: "Sentinel" };
const fundedAt = "2026-11-02T09:00:00.000Z";

function initialStage(index: number): StageRecord {
  // Stage 1 starts funded so the demo has money "held"; later stages wait for the client's deposit.
  const status: StageStatus = index === 0 ? "funded" : "scheduled";
  return { status, history: index === 0 ? [{ status, at: fundedAt }] : [], evidence: {}, reviews: [], replies: {} };
}

const initialWorkspace: ProjectWorkspace = {
  lang: "pt",
  offer: "pending",
  stages: Object.fromEntries(sampleProject.stages.map((stage, index) => [stage.id, initialStage(index)])),
  advisors: [],
  events: [{ id: "EVT-funded-stage-1", at: fundedAt, actor: bankActor, type: "stage_funded", stageId: sampleProject.stages[0].id }],
};
const serverSnapshot: Snapshot = { workspace: initialWorkspace, status: "empty" };
let snapshot = serverSnapshot;
let loaded = false;
const listeners = new Set<() => void>();

// Evidence can only change while the builder holds the stage.
export function canEditEvidence(status: StageStatus) {
  return status === "funded" || status === "rework_requested";
}

// Stored data can be old, edited by hand, or written by an earlier version. Check every field.
function parseLocation(value: unknown): GeoReading {
  const raw = value as Record<string, unknown> | null;
  if (raw?.status === "shared" && typeof raw.lat === "number" && typeof raw.lng === "number" && typeof raw.accuracyM === "number") {
    return { status: "shared", lat: raw.lat, lng: raw.lng, accuracyM: raw.accuracyM };
  }
  if (raw?.status === "refused") return { status: "refused" };
  // "pending" after a reload means the answer never arrived, so treat it as unavailable.
  return { status: "unavailable" };
}

function readEvidence(value: unknown): ItemEvidence | null {
  const raw = value as Record<string, unknown> | null;
  if (typeof raw?.photo !== "string" || !raw.photo.startsWith("data:image/") || typeof raw.capturedAt !== "string") return null;
  return {
    photo: raw.photo,
    capturedAt: raw.capturedAt,
    fileModifiedAt: typeof raw.fileModifiedAt === "string" ? raw.fileModifiedAt : raw.capturedAt,
    location: parseLocation(raw.location),
    note: typeof raw.note === "string" ? raw.note.slice(0, 300) : "",
  };
}

function readReview(value: unknown): StageReview | null {
  const raw = value as Record<string, unknown> | null;
  if ((raw?.outcome !== "approved" && raw?.outcome !== "rework_requested") || typeof raw.reviewer !== "string" || typeof raw.at !== "string") return null;
  const items: Record<string, ItemReview> = {};
  for (const [key, item] of Object.entries((raw.items ?? {}) as Record<string, Record<string, unknown> | null>)) {
    const decision = item?.decision;
    if (decision === "accepted" || decision === "needs_rework" || decision === "unassessed") {
      items[key] = { decision, note: typeof item?.note === "string" ? item.note.slice(0, 500) : "" };
    }
  }
  // Reviews saved before Piece 2b have no `by`; they were made by a person.
  return { outcome: raw.outcome, by: raw.by === "deemed" ? "deemed" : "owner", reviewer: raw.reviewer, at: raw.at, items };
}

function readText(value: unknown, limit: number): Record<string, string> {
  const result: Record<string, string> = {};
  if (value && typeof value === "object") {
    for (const [key, text] of Object.entries(value)) if (typeof text === "string") result[key] = text.slice(0, limit);
  }
  return result;
}

function readStage(value: unknown, fallback: StageRecord): StageRecord {
  const raw = value as Record<string, unknown> | null;
  if (!raw || !isStageStatus(raw.status)) return fallback;
  const evidence: Record<string, ItemEvidence> = {};
  if (raw.evidence && typeof raw.evidence === "object") {
    for (const [key, item] of Object.entries(raw.evidence)) {
      const parsed = readEvidence(item);
      if (parsed) evidence[key] = parsed;
    }
  }
  const history = Array.isArray(raw.history)
    ? raw.history.filter((event): event is StageEvent => isStageStatus(event?.status) && typeof event?.at === "string")
    : [];
  const reviews = Array.isArray(raw.reviews)
    ? raw.reviews.map(readReview).filter((review): review is StageReview => review !== null)
    : [];
  // Migration: the first version stored a single `rework: { itemId, reason, at }`.
  // Convert it to the new list shape on read, so old saved data keeps working.
  const legacy = raw.rework as Record<string, unknown> | null;
  if (!reviews.length && typeof legacy?.itemId === "string" && typeof legacy.reason === "string" && typeof legacy.at === "string") {
    reviews.push({ outcome: "rework_requested", by: "owner", reviewer: "Unknown reviewer", at: legacy.at, items: { [legacy.itemId]: { decision: "needs_rework", note: legacy.reason } } });
  }
  return { status: raw.status, history, evidence, reviews, replies: readText(raw.replies, 500) };
}

const actorRoles: Actor["role"][] = ["builder", "owner", "advisor", "bank", "system"];

function readEvent(value: unknown): ProjectEvent | null {
  const raw = value as Record<string, unknown> | null;
  const actor = raw?.actor as Record<string, unknown> | null;
  if (typeof raw?.id !== "string" || typeof raw.at !== "string" || !eventTypes.includes(raw.type as ProjectEventType)) return null;
  if (!actorRoles.includes(actor?.role as Actor["role"]) || typeof actor?.name !== "string") return null;
  return {
    id: raw.id,
    at: raw.at,
    actor: { role: actor.role as Actor["role"], name: actor.name.slice(0, 80) },
    type: raw.type as ProjectEventType,
    stageId: typeof raw.stageId === "string" ? raw.stageId : undefined,
    itemKey: typeof raw.itemKey === "string" ? raw.itemKey : undefined,
    text: typeof raw.text === "string" ? raw.text.slice(0, 500) : undefined,
    count: typeof raw.count === "number" ? raw.count : undefined,
    simulated: raw.simulated === true ? true : undefined,
  };
}

function readStoredWorkspace(): Snapshot {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return serverSnapshot;
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (!value || typeof value !== "object") return serverSnapshot;
    const stages = (value.stages ?? {}) as Record<string, unknown>;
    const advisors = Array.isArray(value.advisors)
      ? value.advisors.filter((item): item is Advisor => typeof item?.id === "string" && typeof item?.name === "string" && typeof item?.relationship === "string")
      : [];
    const events = Array.isArray(value.events)
      ? value.events.map(readEvent).filter((event): event is ProjectEvent => event !== null)
      : initialWorkspace.events; // data saved before the activity log existed starts with the funding event
    return {
      status: "saved",
      workspace: {
        lang: value.lang === "en" ? "en" : "pt",
        offer: value.offer === "accepted" || value.offer === "declined" ? value.offer : "pending",
        stages: Object.fromEntries(sampleProject.stages.map((stage, index) => [stage.id, readStage(stages[stage.id], initialStage(index))])),
        advisors,
        events,
      },
    };
  } catch {
    return { workspace: initialWorkspace, status: "unavailable" };
  }
}

function notify() {
  listeners.forEach((listener) => listener());
}

function write(workspace: ProjectWorkspace) {
  let status: Snapshot["status"] = "saved";
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(workspace));
  } catch {
    // Usually QuotaExceededError when photos fill the browser's storage. Keep working in memory.
    status = "unavailable";
  }
  snapshot = { workspace, status };
  notify();
}

type NewEvent = Omit<ProjectEvent, "id" | "at">;

// Every change goes through here: the new state and its log entries are saved in one write,
// so the log can never show something that did not happen, or miss something that did.
function commit(change: (workspace: ProjectWorkspace) => ProjectWorkspace, events: NewEvent[] = []) {
  const next = change(snapshot.workspace);
  const at = nowIso();
  write({ ...next, events: [...next.events, ...events.map((event) => ({ ...event, id: newId("EVT"), at }))] });
}

function updateStage(stageId: string, change: (stage: StageRecord) => StageRecord, events: NewEvent[] = []) {
  commit((workspace) => {
    const current = workspace.stages[stageId];
    if (!current) throw new Error(`Unknown stage ${stageId}`);
    return { ...workspace, stages: { ...workspace.stages, [stageId]: change(current) } };
  }, events);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Loading on subscription keeps the server render consistent with hydration.
  if (!loaded) {
    snapshot = readStoredWorkspace();
    loaded = true;
  }
  // The storage event fires in OTHER tabs, so /owner and /builder stay in sync side by side.
  function syncFromAnotherTab(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) {
      snapshot = readStoredWorkspace();
      notify();
    }
  }
  window.addEventListener("storage", syncFromAnotherTab);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", syncFromAnotherTab);
  };
}

export function setBuilderLang(lang: Lang) {
  write({ ...snapshot.workspace, lang });
}

export function decideOffer(offer: ProjectWorkspace["offer"]) {
  const type: ProjectEventType = offer === "accepted" ? "offer_accepted" : offer === "declined" ? "offer_declined" : "offer_reopened";
  commit((workspace) => ({ ...workspace, offer }), [{ actor: builderActor, type }]);
}

export function saveEvidence(stageId: string, itemKey: string, evidence: ItemEvidence) {
  updateStage(stageId, (stage) => {
    if (!canEditEvidence(stage.status)) throw new Error(`Stage ${stageId} is ${stage.status}; evidence is locked`);
    return { ...stage, evidence: { ...stage.evidence, [itemKey]: evidence } };
  });
}

// Location arrives seconds after the photo. If the builder retook the photo in the meantime,
// capturedAt no longer matches and the late answer is dropped instead of landing on the wrong photo.
export function patchEvidence(stageId: string, itemKey: string, capturedAt: string, patch: Partial<Pick<ItemEvidence, "location" | "note">>) {
  const existing = snapshot.workspace.stages[stageId]?.evidence[itemKey];
  if (!existing || existing.capturedAt !== capturedAt) return;
  updateStage(stageId, (stage) => ({ ...stage, evidence: { ...stage.evidence, [itemKey]: { ...existing, ...patch } } }));
}

export function latestReview(stage: StageRecord): StageReview | undefined {
  return stage.reviews[stage.reviews.length - 1];
}

function requiredKeys(stageId: string) {
  return sampleProject.stages.find((stage) => stage.id === stageId)?.checklist.map((item) => item.id) ?? [];
}

// The owner's decision. The rules live here, not in the button, so no screen can skip them.
// Returns a list of problems; an empty list means the decision was saved.
export function recordReview(stageId: string, outcome: StageReview["outcome"], items: Record<string, ItemReview>, actor: Actor): string[] {
  const projectStage = sampleProject.stages.find((stage) => stage.id === stageId);
  const current = snapshot.workspace.stages[stageId];
  if (!projectStage || !current) return [`Unknown stage ${stageId}`];
  // Authorization: hiding the buttons from advisors is not enough; the action itself checks the role.
  if (actor.role !== "owner") return ["Only the owner can approve or request rework. Advisors can comment."];

  const problems: string[] = [];
  const required = requiredKeys(stageId);
  const decided = (key: string) => items[key] ?? { decision: "unassessed", note: "" };

  if (outcome === "approved") {
    for (const key of required) {
      if (decided(key).decision !== "accepted") problems.push(`Every required item must be Accepted to approve (${key}).`);
    }
    for (const [key, review] of Object.entries(items)) {
      const flags = flagsForItem(key, current.evidence, projectStage, sampleProject.plot, required.includes(key));
      if (review.decision === "accepted" && flags.length && !review.note.trim()) problems.push(`Explain why you accept ${key} despite its warnings.`);
    }
  } else {
    const rework = Object.entries(items).filter(([, review]) => review.decision === "needs_rework");
    if (!rework.length) problems.push("Mark at least one item Needs rework.");
    for (const [key, review] of rework) {
      if (!review.note.trim()) problems.push(`Tell the builder what to fix for ${key}.`);
    }
  }
  if (problems.length) return problems;

  const reworkCount = Object.values(items).filter((review) => review.decision === "needs_rework").length;
  // Check the transition and write status, history, review, and log entry together: one save, all or nothing.
  updateStage(stageId, (stage) => {
    assertStageTransition(stage.status, outcome);
    const at = nowIso();
    return {
      ...stage,
      status: outcome,
      history: [...stage.history, { status: outcome, at }],
      reviews: [...stage.reviews, { outcome, by: "owner", reviewer: actor.name, at, items }],
    };
  }, [{ actor, type: outcome, stageId, count: outcome === "rework_requested" ? reworkCount : undefined }]);
  return [];
}

// Runs the 7-day rule for one stage at time `now`. In production a scheduled job calls this for every
// stage. It is idempotent: running it twice has the same effect as once, because an approved stage
// cannot be approved again and the warning note is only logged once per submission.
export function applyDeadline(stageId: string, now: number, simulated = false): "not_due" | "deemed_approved" | "waiting_on_warnings" {
  const projectStage = sampleProject.stages.find((stage) => stage.id === stageId);
  const current = snapshot.workspace.stages[stageId];
  const deadline = current ? responseDeadline(current) : null;
  if (!projectStage || !current || deadline === null || now < deadline) return "not_due";

  const required = requiredKeys(stageId);
  const warned = itemsWithWarnings(required, current.evidence, projectStage, sampleProject.plot);
  if (warned.length) {
    const submittedAt = current.history.findLast((event) => event.status === "under_review")?.at ?? "";
    const alreadyLogged = snapshot.workspace.events.some((event) => event.type === "deadline_passed_with_warnings" && event.stageId === stageId && event.at >= submittedAt);
    if (!alreadyLogged) commit((workspace) => workspace, [{ actor: systemActor, type: "deadline_passed_with_warnings", stageId, count: warned.length, simulated }]);
    return "waiting_on_warnings";
  }

  updateStage(stageId, (stage) => {
    assertStageTransition(stage.status, "approved");
    const at = nowIso();
    const items = Object.fromEntries(required.map((key) => [key, { decision: "accepted" as const, note: "" }]));
    return {
      ...stage,
      status: "approved",
      history: [...stage.history, { status: "approved", at }],
      reviews: [...stage.reviews, { outcome: "approved", by: "deemed", reviewer: "Automatic: no owner response in 7 days", at, items }],
    };
  }, [{ actor: systemActor, type: "deemed_approved", stageId, simulated }]);
  return "deemed_approved";
}

export function inviteAdvisor(name: string, relationship: string, actor: Actor): string[] {
  if (actor.role !== "owner") return ["Only the owner can invite advisors."];
  if (!name.trim() || !relationship.trim()) return ["Enter a name and how they relate to the project."];
  commit(
    (workspace) => ({ ...workspace, advisors: [...workspace.advisors, { id: newId("ADV"), name: name.trim().slice(0, 60), relationship: relationship.trim().slice(0, 60) }] }),
    [{ actor, type: "advisor_invited", text: `${name.trim()} (${relationship.trim()})` }],
  );
  return [];
}

export function addComment(stageId: string, itemKey: string, text: string, actor: Actor): string[] {
  if (actor.role !== "owner" && actor.role !== "advisor") return ["Only the owner and invited advisors can comment."];
  if (!text.trim()) return ["Write a comment first."];
  commit((workspace) => workspace, [{ actor, type: "comment", stageId, itemKey, text: text.trim().slice(0, 500) }]);
  return [];
}

// Demo stand-in for the partner bank's confirmation. In a real system this arrives from the bank, never from Sentinel.
export function simulateBankRelease(stageId: string) {
  updateStage(stageId, (stage) => {
    assertStageTransition(stage.status, "released");
    return { ...stage, status: "released", history: [...stage.history, { status: "released", at: nowIso() }] };
  }, [{ actor: bankActor, type: "released", stageId, simulated: true }]);
}

// Submitting puts the stage straight into the owner's queue: two recorded steps, one save.
// Replies answer the last rework reasons, item by item.
export function submitStage(stageId: string, requiredItemIds: string[], replies: Record<string, string> = {}) {
  const submissions = (snapshot.workspace.stages[stageId]?.history ?? []).filter((event) => event.status === "submitted").length + 1;
  const cleanReplies = Object.fromEntries(Object.entries(replies).map(([key, text]) => [key, text.trim().slice(0, 500)]).filter(([, text]) => text));
  updateStage(stageId, (stage) => {
    const missing = requiredItemIds.filter((id) => !stage.evidence[id]);
    if (missing.length) throw new Error(`Missing evidence: ${missing.join(", ")}`);
    assertStageTransition(stage.status, "submitted");
    assertStageTransition("submitted", "under_review");
    const at = nowIso();
    return {
      ...stage,
      status: "under_review",
      replies: cleanReplies,
      history: [...stage.history, { status: "submitted", at }, { status: "under_review", at }],
    };
  }, [{ actor: builderActor, type: "stage_submitted", stageId, count: submissions }]);
}

export function resetProjectWorkspace() {
  let status: Snapshot["status"] = "empty";
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    status = "unavailable";
  }
  snapshot = { workspace: { ...initialWorkspace, lang: snapshot.workspace.lang }, status };
  notify();
}

export function useProjectWorkspace() {
  return useSyncExternalStore(subscribe, () => snapshot, () => serverSnapshot);
}
