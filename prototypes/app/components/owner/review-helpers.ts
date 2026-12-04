import { sampleProject, type Stage } from "@/app/data/builder-project";
import { flagsForItem, type Flag } from "@/app/data/evidence-checks";
import { invoiceKey, type StageRecord } from "@/app/hooks/use-project-workspace";

// Items the reviewer looks at: every required checklist item, plus the invoice if one was sent.
export function reviewKeys(stage: Stage, record: StageRecord) {
  const keys = stage.checklist.map((item) => item.id);
  return record.evidence[invoiceKey] ? [...keys, invoiceKey] : keys;
}

export function itemLabel(stage: Stage, key: string) {
  return stage.checklist.find((item) => item.id === key)?.label.en ?? "Materials invoice (optional)";
}

export function itemFlags(stage: Stage, record: StageRecord, key: string): Flag[] {
  return flagsForItem(key, record.evidence, stage, sampleProject.plot, key !== invoiceKey);
}

// What the owner should look for in each photo, in plain words.
export function itemHint(stage: Stage, key: string) {
  return stage.checklist.find((item) => item.id === key)?.hint.en ?? "The whole invoice, readable. Check the amounts and that it lists the materials for this stage.";
}
