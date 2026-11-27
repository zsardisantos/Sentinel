// Run with `npm test`. Node runs TypeScript directly by removing the types first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { distanceMeters, flagsForItem } from "./evidence-checks.ts";
import type { ItemEvidence } from "../hooks/use-project-workspace.ts";

const plot = { lat: 14.9246, lng: -23.5285 };
const stage = { windowStart: "2026-11-02", targetDate: "2026-12-04" };

// A clean photo: on the plot, inside the window, fresh file. Tests change one thing at a time.
function photo(overrides: Partial<ItemEvidence> = {}): ItemEvidence {
  return {
    photo: "data:image/jpeg;base64,AAA",
    capturedAt: "2026-11-10T10:00:00.000Z",
    fileModifiedAt: "2026-11-10T09:59:58.000Z",
    location: { status: "shared", lat: 14.9247, lng: -23.5284, accuracyM: 8 },
    note: "",
    ...overrides,
  };
}

const codes = (evidence: Record<string, ItemEvidence>, key = "rebar", required = true) =>
  flagsForItem(key, evidence, stage, plot, required).map((flag) => flag.code);

test("distance is zero for the same point", () => {
  assert.equal(distanceMeters(plot, plot), 0);
});

test("0.001 degrees of latitude is about 111 m", () => {
  const meters = distanceMeters(plot, { lat: plot.lat + 0.001, lng: plot.lng });
  assert.ok(Math.abs(meters - 111.2) < 0.5, `got ${meters}`);
});

test("a clean photo has no flags", () => {
  assert.deepEqual(codes({ rebar: photo() }), []);
});

test("a missing required item is flagged, a missing optional one is not", () => {
  assert.deepEqual(codes({}), ["missing"]);
  assert.deepEqual(codes({}, "invoice", false), []);
});

test("refused location is flagged", () => {
  assert.deepEqual(codes({ rebar: photo({ location: { status: "refused" } }) }), ["no_location"]);
});

test("a photo 3 km away is flagged", () => {
  const far = photo({ location: { status: "shared", lat: 14.9246, lng: -23.5007, accuracyM: 10 } });
  assert.deepEqual(codes({ rebar: far }), ["far_from_plot"]);
});

test("photos before the window opens or after the target day are flagged", () => {
  const early = "2026-11-01T23:59:00.000Z";
  const late = "2026-12-05T00:00:00.000Z";
  assert.deepEqual(codes({ rebar: photo({ capturedAt: early, fileModifiedAt: early }) }), ["outside_window"]);
  assert.deepEqual(codes({ rebar: photo({ capturedAt: late, fileModifiedAt: late }) }), ["outside_window"]);
  const lastMinute = "2026-12-04T23:59:00.000Z";
  assert.deepEqual(codes({ rebar: photo({ capturedAt: lastMinute, fileModifiedAt: lastMinute }) }), []);
});

test("an old gallery file is flagged", () => {
  assert.deepEqual(codes({ rebar: photo({ fileModifiedAt: "2026-10-01T10:00:00.000Z" }) }), ["file_time_mismatch"]);
});

test("the same photo on two items flags both", () => {
  const evidence = { rebar: photo(), pour: photo() };
  assert.deepEqual(codes(evidence, "rebar"), ["duplicate_photo"]);
  assert.deepEqual(codes(evidence, "pour"), ["duplicate_photo"]);
});
