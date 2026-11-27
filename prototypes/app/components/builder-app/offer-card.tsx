import { projectTotalMinor, sampleProject, type Lang } from "@/app/data/builder-project";
import type { BuilderStrings } from "@/app/data/builder-strings";
import { decideOffer, type ProjectWorkspace } from "@/app/hooks/use-project-workspace";
import { formatCve } from "@/app/utils/format";
import { BankIcon, ClockIcon } from "@/app/components/icons";
import StageList from "@/app/components/stage-list";

type Props = { offer: ProjectWorkspace["offer"]; lang: Lang; t: BuilderStrings };

const firstName = sampleProject.client.name.split(" ")[0];

export default function OfferCard({ offer, lang, t }: Props) {
  const { client, plot, home, stages } = sampleProject;
  if (offer === "declined") {
    return <section className="card">
      <p className="card-lead">{t.offer.declined}</p>
      <button className="btn btn-secondary" onClick={() => decideOffer("pending")}>{t.offer.undo}</button>
    </section>;
  }
  return <section className="card" aria-labelledby="offer-title">
    <span className="pill tone-active">{t.offer.badge}</span>
    <h1 id="offer-title" className="card-title">{t.offer.title}</h1>
    <dl className="facts">
      <div><dt>{t.offer.client}</dt><dd>{client.name}</dd></div>
      <div><dt>{t.offer.place}</dt><dd>{plot.label}</dd></div>
      <div><dt>{t.offer.home}</dt><dd>{home[lang]}</dd></div>
      <div className="facts-total"><dt>{t.offer.total}</dt><dd>{formatCve(projectTotalMinor, lang)}</dd></div>
    </dl>
    <p className="note note-good"><BankIcon />{t.offer.bankHeld}</p>
    <h2 className="section-title">{t.offer.stagesTitle(stages.length)}</h2>
    <StageList lang={lang} />
    <p className="note"><ClockIcon />{t.offer.rule(firstName)}</p>
    <div className="actions">
      <button className="btn btn-secondary" onClick={() => decideOffer("declined")}>{t.offer.decline}</button>
      <button className="btn btn-primary" onClick={() => { decideOffer("accepted"); window.scrollTo({ top: 0 }); }}>{t.offer.accept}</button>
    </div>
  </section>;
}
