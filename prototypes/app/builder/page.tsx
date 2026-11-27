"use client";

import { sampleProject } from "@/app/data/builder-project";
import { builderStrings } from "@/app/data/builder-strings";
import { resetProjectWorkspace, setBuilderLang, useProjectWorkspace } from "@/app/hooks/use-project-workspace";
import OfferCard from "@/app/components/builder-app/offer-card";
import StageCard from "@/app/components/builder-app/stage-card";
import ChangeRequest from "@/app/components/builder-app/change-request";
import StageList from "@/app/components/stage-list";
import ActivityLog from "@/app/components/activity-log";

// One page, no tabs. The top card always answers "what do I do now?"; everything else sits below it,
// and the rarely used parts are folded away.
export default function BuilderPage() {
  const { workspace, status } = useProjectWorkspace();
  const lang = workspace.lang;
  const t = builderStrings[lang];
  const accepted = workspace.offer === "accepted";
  const statuses = Object.fromEntries(sampleProject.stages.map((stage) => {
    const stageStatus = workspace.stages[stage.id].status;
    return [stage.id, { status: stageStatus, label: t.stages.statusLabels[stageStatus] }];
  }));

  function reset() {
    if (window.confirm(t.resetConfirm)) resetProjectWorkspace();
  }

  return <main className="app" lang={lang === "pt" ? "pt-CV" : "en"}>
    <div className="app-topbar">
      <span className="pill">{t.example}</span>
      <button className="link-button" onClick={() => setBuilderLang(lang === "pt" ? "en" : "pt")}>{t.switchTo}</button>
    </div>

    {accepted
      ? <StageCard record={workspace.stages[sampleProject.stages[0].id]} storageFull={status === "unavailable"} lang={lang} t={t} />
      : <OfferCard offer={workspace.offer} lang={lang} t={t} />}

    {accepted && <section className="section">
      <h2 className="section-title">{t.stages.title}</h2>
      <StageList lang={lang} statuses={statuses} />
    </section>}

    <details className="fold">
      <summary>{t.history}</summary>
      <ActivityLog events={workspace.events} lang={lang} simulatedLabel={t.simulated} />
    </details>
    {accepted && <details className="fold">
      <summary>{t.change.title}</summary>
      <ChangeRequest lang={lang} t={t} />
    </details>}

    <p className="app-foot">
      <span>{status === "unavailable" ? t.storageUnavailable : t.saved}</span>
      <button className="link-button" onClick={reset}>{t.reset}</button>
    </p>
  </main>;
}
