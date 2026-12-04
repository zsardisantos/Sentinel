import { test } from "node:test";
import assert from "node:assert/strict";
import { responseDeadline, timeLeft } from "./deadlines.ts";
import { itemsWithWarnings } from "./evidence-checks.ts";
import type { ItemEvidence, StageRecord } from "../hooks/use-project-workspace.ts";

const day = 24 * 60 * 60 * 1000;
const submitted = "2026-11-12T10:00:00.000Z";
const underReview: Pick<StageRecord, "status" | "history"> = {
  status: "under_review",
  history: [{ status: "funded", at: "2026-11-02T09:00:00.000Z" }, { status: "submitted", at: submitted }, { status: "under_review", at: submitted }],
};

test("the deadline is 7 days after the stage entered review", () => {
  assert.equal(responseDeadline(underReview), Date.parse(submitted) + 7 * day);
});

test("no deadline unless the owner owes a response", () => {
  assert.equal(responseDeadline({ ...underReview, status: "rework_requested" }), null);
  assert.equal(responseDeadline({ ...underReview, status: "approved" }), null);
});

test("a resubmission restarts the clock", () => {
  const resubmitted = "2026-11-20T08:00:00.000Z";
  const record = { ...underReview, history: [...underReview.history, { status: "rework_requested" as const, at: "2026-11-13T09:00:00.000Z" }, { status: "submitted" as const, at: resubmitted }, { status: "under_review" as const, at: resubmitted }] };
  assert.equal(responseDeadline(record), Date.parse(resubmitted) + 7 * day);
});

test("time left counts down and then reports overdue", () => {
  const deadline = Date.parse(submitted) + 7 * day;
  assert.deepEqual(timeLeft(deadline, Date.parse(submitted)), { overdue: false, days: 7, hours: 0 });
  assert.deepEqual(timeLeft(deadline, deadline - 90 * 60 * 1000), { overdue: false, days: 0, hours: 1 });
  assert.equal(timeLeft(deadline, deadline).overdue, true);
});

const plot = { lat: 14.9246, lng: -23.5285 };
const stage = { windowStart: "2026-11-02", targetDate: "2026-12-04" };
const clean = (photo: string): ItemEvidence => ({
  photo,
  capturedAt: "2026-11-10T10:00:00.000Z",
  fileModifiedAt: "2026-11-10T10:00:00.000Z",
  location: { status: "shared", lat: 14.9247, lng: -23.5284, accuracyM: 8 },
  note: "",
});

test("clean evidence has no warned items, so silence can approve it", () => {
  assert.deepEqual(itemsWithWarnings(["a", "b"], { a: clean("p1"), b: clean("p2") }, stage, plot), []);
});

test("one warned item blocks automatic approval, including the optional invoice", () => {
  const evidence = { a: clean("p1"), b: clean("p2"), invoice: { ...clean("p3"), location: { status: "refused" as const } } };
  assert.deepEqual(itemsWithWarnings(["a", "b"], evidence, stage, plot), ["invoice"]);
  assert.deepEqual(itemsWithWarnings(["a", "b"], { a: clean("p1") }, stage, plot), ["b"]);
});
