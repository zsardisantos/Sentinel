// Automatic checks on a builder's evidence. Pure functions: same input, same output, no storage, no screen.
// Flags are recomputed every time instead of being saved, so a rule change applies to old submissions too
// and a saved flag can never disagree with the evidence it describes.
// Only type imports here, so `node --test` can run this file without Next.js.
import type { Stage } from "./builder-project";
import type { ItemEvidence } from "../hooks/use-project-workspace";

export type FlagCode = "missing" | "no_location" | "far_from_plot" | "outside_window" | "file_time_mismatch" | "duplicate_photo";
export type Flag = { code: FlagCode; detail: string };
export type Point = { lat: number; lng: number };

export const maxDistanceM = 200;
export const maxFileGapHours = 24;

// Haversine: distance between two points on a sphere. Good to a few meters at this scale.
export function distanceMeters(a: Point, b: Point): number {
  const earthRadiusM = 6_371_000;
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusM * Math.asin(Math.sqrt(h));
}

export function distanceFromPlot(evidence: ItemEvidence, plot: Point): number | null {
  return evidence.location.status === "shared" ? Math.round(distanceMeters(evidence.location, plot)) : null;
}

export function flagsForItem(
  itemKey: string,
  evidence: Record<string, ItemEvidence>,
  stage: Pick<Stage, "windowStart" | "targetDate">,
  plot: Point,
  required: boolean,
): Flag[] {
  const item = evidence[itemKey];
  if (!item) return required ? [{ code: "missing", detail: "No photo submitted for this item." }] : [];

  const flags: Flag[] = [];
  const distance = distanceFromPlot(item, plot);
  if (distance === null) {
    flags.push({ code: "no_location", detail: `Location ${item.location.status === "refused" ? "refused" : "unavailable"} when the photo was taken.` });
  } else if (distance > maxDistanceM) {
    flags.push({ code: "far_from_plot", detail: `Taken ${formatDistance(distance)} from the plot (limit ${maxDistanceM} m).` });
  }

  // Window runs from the start of windowStart to the end of targetDate, in UTC.
  const taken = Date.parse(item.capturedAt);
  const opens = Date.parse(stage.windowStart);
  const closes = Date.parse(stage.targetDate) + 24 * 60 * 60 * 1000;
  if (taken < opens || taken >= closes) {
    flags.push({ code: "outside_window", detail: `Taken outside the stage window (${stage.windowStart} to ${stage.targetDate}).` });
  }

  const gapHours = Math.abs(taken - Date.parse(item.fileModifiedAt)) / (60 * 60 * 1000);
  if (gapHours > maxFileGapHours) {
    flags.push({ code: "file_time_mismatch", detail: `The file is ${Math.round(gapHours / 24)} days older than the capture time. It may be an old gallery photo.` });
  }

  const sameAs = Object.keys(evidence).filter((key) => key !== itemKey && evidence[key].photo === item.photo);
  if (sameAs.length) {
    flags.push({ code: "duplicate_photo", detail: `The same photo is used for: ${sameAs.join(", ")}.` });
  }
  return flags;
}

export function formatDistance(meters: number): string {
  return meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1)} km`;
}

// Keys of items with at least one automatic warning. Deemed acceptance only happens when this is empty.
export function itemsWithWarnings(
  requiredKeys: string[],
  evidence: Record<string, ItemEvidence>,
  stage: Pick<Stage, "windowStart" | "targetDate">,
  plot: Point,
): string[] {
  const keys = [...new Set([...requiredKeys, ...Object.keys(evidence)])];
  return keys.filter((key) => flagsForItem(key, evidence, stage, plot, requiredKeys.includes(key)).length > 0);
}
