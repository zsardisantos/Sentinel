import type { StageStatus } from "@/app/data/stage-status";

// Status words from the owner's point of view.
export const ownerStatusLabels: Record<StageStatus, string> = {
  scheduled: "Not funded yet",
  funded: "Builder working",
  submitted: "Photos sent",
  under_review: "Your review",
  rework_requested: "Builder fixing",
  approved: "Approved",
  released: "Paid",
};
