"use client";

import Link from "next/link";
import { useState } from "react";
import { sampleBuilders } from "@/app/data/builders";
import { localChecks, onlineChecks, type VerificationCheck } from "@/app/data/verification";

type Status = VerificationCheck["status"];
const statuses: Status[] = ["Reviewed", "Follow-up needed", "Not assessed"];
const checks = [...onlineChecks, ...localChecks];

export default function ProviderChecks() {
  // Key = "teamId:check title". In memory only: a reload starts from the sample statuses again.
  const [marks, setMarks] = useState<Record<string, Status>>({});

  return <section aria-labelledby="providers-heading">
    <h2 id="providers-heading" className="section-title">Provider checks</h2>
    <p className="muted small">The same illustrative checklist for every sample team. Marks here are not saved and do not verify a real business.</p>
    <div className="stack">
      {sampleBuilders.map((team) => {
        const reviewed = checks.filter((check) => (marks[`${team.id}:${check.title}`] ?? check.status) === "Reviewed").length;
        return <details key={team.id} className="fold provider">
          <summary><span><strong>{team.name}</strong><span className="small muted"> · {team.teamType} · {team.location}</span></span><span className="small">{reviewed}/{checks.length} reviewed</span></summary>
          <ul>
            {checks.map((check) => {
              const key = `${team.id}:${check.title}`;
              return <li key={key}>
                <label htmlFor={key}>{check.title}</label>
                <select id={key} className="input" value={marks[key] ?? check.status} onChange={(event) => setMarks({ ...marks, [key]: event.target.value as Status })}>
                  {statuses.map((status) => <option key={status}>{status}</option>)}
                </select>
              </li>;
            })}
          </ul>
          <Link className="link" href={`/b?team=${team.id}`}>Open {team.name}&apos;s verification record →</Link>
        </details>;
      })}
    </div>
  </section>;
}
