import { sampleProject, type Lang } from "@/app/data/builder-project";
import type { Actor, ProjectEvent, ProjectEventType } from "@/app/hooks/use-project-workspace";

// Turns a stored event into a sentence in the reader's language. The event stays data;
// only this file knows the wording, so changing a sentence never touches saved history.

const roleNames: Record<Lang, Record<Actor["role"], string>> = {
  pt: { builder: "Construtor", owner: "Proprietária", advisor: "Conselheiro", bank: "Banco", system: "Sistema" },
  en: { builder: "Builder", owner: "Owner", advisor: "Advisor", bank: "Bank", system: "System" },
};

function stageName(stageId: string | undefined, lang: Lang) {
  const stage = sampleProject.stages.find((item) => item.id === stageId);
  return stage ? (lang === "pt" ? `etapa ${stage.number} (${stage.title.pt})` : `stage ${stage.number} (${stage.title.en})`) : "";
}

function itemName(stageId: string | undefined, itemKey: string | undefined, lang: Lang) {
  const item = sampleProject.stages.find((stage) => stage.id === stageId)?.checklist.find((entry) => entry.id === itemKey);
  if (item) return item.label[lang];
  return itemKey === "invoice" ? (lang === "pt" ? "fatura" : "invoice") : "";
}

type Describe = (event: ProjectEvent, stage: string, item: string) => string;

// Record<ProjectEventType, ...> means adding an event type without a sentence will not compile.
const sentences: Record<Lang, Record<ProjectEventType, Describe>> = {
  pt: {
    stage_funded: (_, stage) => `Fundos da ${stage} retidos pelo banco`,
    offer_accepted: () => "Aceitou a proposta",
    offer_declined: () => "Recusou a proposta",
    offer_reopened: () => "Reabriu a proposta",
    stage_submitted: (event, stage) => (event.count ?? 1) > 1 ? `Reenviou provas da ${stage} (envio ${event.count})` : `Enviou provas da ${stage}`,
    rework_requested: (event, stage) => `Pediu correção de ${event.count ?? 1} ${event.count === 1 ? "item" : "itens"} na ${stage}`,
    approved: (_, stage) => `Aprovou a ${stage}`,
    deemed_approved: (_, stage) => `A ${stage} foi aprovada automaticamente: sem resposta da proprietária em 7 dias`,
    deadline_passed_with_warnings: (event, stage) => `Prazo da ${stage} passou com ${event.count} ${event.count === 1 ? "aviso" : "avisos"} em aberto; a aguardar a proprietária`,
    advisor_invited: (event) => `Convidou ${event.text} como conselheiro`,
    comment: (event, stage, item) => `Comentou ${item ? `"${item}"` : `a ${stage}`}: ${event.text}`,
    released: (_, stage) => `Libertou o pagamento da ${stage}`,
  },
  en: {
    stage_funded: (_, stage) => `Funds for ${stage} held by the bank`,
    offer_accepted: () => "Accepted the offer",
    offer_declined: () => "Declined the offer",
    offer_reopened: () => "Reopened the offer",
    stage_submitted: (event, stage) => (event.count ?? 1) > 1 ? `Resubmitted evidence for ${stage} (submission ${event.count})` : `Submitted evidence for ${stage}`,
    rework_requested: (event, stage) => `Requested rework on ${event.count ?? 1} ${event.count === 1 ? "item" : "items"} in ${stage}`,
    approved: (_, stage) => `Approved ${stage}`,
    deemed_approved: (_, stage) => `${stage[0].toUpperCase()}${stage.slice(1)} approved automatically: no owner response in 7 days`,
    deadline_passed_with_warnings: (event, stage) => `Deadline for ${stage} passed with ${event.count} open ${event.count === 1 ? "warning" : "warnings"}; waiting for the owner`,
    advisor_invited: (event) => `Invited ${event.text} as an advisor`,
    comment: (event, stage, item) => `Commented on ${item ? `"${item}"` : stage}: ${event.text}`,
    released: (_, stage) => `Released payment for ${stage}`,
  },
};

export function describeEvent(event: ProjectEvent, lang: Lang): string {
  return sentences[lang][event.type](event, stageName(event.stageId, lang), itemName(event.stageId, event.itemKey, lang));
}

export function describeActor(actor: Actor, lang: Lang): string {
  return `${actor.name} · ${roleNames[lang][actor.role]}`;
}
