"use client";

import { useState, type FormEvent } from "react";
import { inviteAdvisor, type Actor, type Advisor } from "@/app/hooks/use-project-workspace";

type Props = { advisors: Advisor[]; actor: Actor };

export default function Advisors({ advisors, actor }: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [problems, setProblems] = useState<string[]>([]);

  function invite(event: FormEvent) {
    event.preventDefault();
    const result = inviteAdvisor(name, relationship, actor);
    setProblems(result);
    if (!result.length) { setName(""); setRelationship(""); setOpen(false); }
  }

  return <section className="section" aria-labelledby="advisors-title">
    <h2 id="advisors-title" className="section-title">People helping you</h2>
    {advisors.length === 0 && <p className="muted">Invite someone who knows construction, or family nearby, to check photos with you. They can comment. Only you approve.</p>}
    {advisors.length > 0 && <ul className="people">{advisors.map((advisor) => <li key={advisor.id}>
      <span className="avatar" aria-hidden="true">{advisor.name.slice(0, 1).toUpperCase()}</span>
      <span><strong>{advisor.name}</strong><span className="muted small block">{advisor.relationship}</span></span>
    </li>)}</ul>}
    {actor.role === "owner" && (open
      ? <form className="stack" onSubmit={invite}>
          <input className="input" aria-label="Name" placeholder="Name, e.g. João Tavares" value={name} maxLength={60} autoFocus onChange={(event) => setName(event.target.value)} />
          <input className="input" aria-label="Who they are" placeholder="Who they are, e.g. cousin in Praia" value={relationship} maxLength={60} onChange={(event) => setRelationship(event.target.value)} />
          {problems.length > 0 && <p className="text-warn small" role="alert">{problems.join(" ")}</p>}
          <div className="actions">
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn btn-primary">Invite</button>
          </div>
          <p className="muted small">Example only: no invitation is sent.</p>
        </form>
      : <button className="btn btn-secondary" onClick={() => setOpen(true)}>+ Invite someone</button>)}
  </section>;
}
