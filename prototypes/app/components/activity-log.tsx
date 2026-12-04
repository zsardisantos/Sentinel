import type { Lang } from "@/app/data/builder-project";
import { describeActor, describeEvent } from "@/app/data/activity-strings";
import type { ProjectEvent } from "@/app/hooks/use-project-workspace";
import { formatDateTime } from "@/app/utils/format";

type Props = { events: ProjectEvent[]; lang: Lang; simulatedLabel: string };

// The same log for builder and owner. Newest first, nothing editable.
export default function ActivityLog({ events, lang, simulatedLabel }: Props) {
  return <ol className="activity-log">
    {[...events].reverse().map((event) => <li key={event.id} className={`activity-${event.actor.role}`}>
      <p className="activity-what">{describeEvent(event, lang)}{event.simulated && <span className="activity-sim"> {simulatedLabel}</span>}</p>
      <p className="activity-who">{describeActor(event.actor, lang)} · {formatDateTime(event.at, lang)}</p>
    </li>)}
  </ol>;
}
