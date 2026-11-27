"use client";

import { useState } from "react";
import { sampleProject } from "@/app/data/builder-project";
import { responseDeadline, simulatedWeekMs } from "@/app/data/deadlines";
import { applyDeadline, simulateBankRelease, type ProjectWorkspace } from "@/app/hooks/use-project-workspace";

type Props = { workspace: ProjectWorkspace; viewerId: string; onViewer: (id: string) => void };

// Everything that is only there for the demo lives in this one strip, so the real screen stays clean.
export default function DemoBar({ workspace, viewerId, onViewer }: Props) {
  const [message, setMessage] = useState("");
  const waiting = sampleProject.stages.filter((stage) => responseDeadline(workspace.stages[stage.id]) !== null);
  const approved = sampleProject.stages.filter((stage) => workspace.stages[stage.id].status === "approved");

  function skipWeek() {
    // In production a scheduled job runs this rule; here a button stands in for a week passing.
    const results = waiting.map((stage) => {
      const result = applyDeadline(stage.id, Date.now() + simulatedWeekMs, true);
      return result === "deemed_approved" ? `Stage ${stage.number} approved automatically.` : result === "waiting_on_warnings" ? `Stage ${stage.number} has warnings, so it still waits for the owner.` : "";
    });
    setMessage(results.filter(Boolean).join(" ") || "Nothing was due.");
  }

  function bankPays() {
    approved.forEach((stage) => simulateBankRelease(stage.id));
    setMessage("The bank's payment was simulated.");
  }

  return <div className="demo-bar" role="region" aria-label="Demo controls">
    <span className="demo-label">Demo</span>
    <label>
      <span className="sr-only">Viewing as</span>
      <select value={viewerId} onChange={(event) => onViewer(event.target.value)}>
        <option value="owner">As {sampleProject.client.name.split(" ")[0]} (owner)</option>
        {workspace.advisors.map((advisor) => <option key={advisor.id} value={advisor.id}>As {advisor.name.split(" ")[0]} (advisor)</option>)}
      </select>
    </label>
    {waiting.length > 0 && <button onClick={skipWeek}>Skip 7 days</button>}
    {approved.length > 0 && <button onClick={bankPays}>Bank pays</button>}
    {message && <span role="status" className="demo-message">{message}</span>}
  </div>;
}
