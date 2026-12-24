import { eventDate, eventDay, eventTime, eventWeekday } from "../lib/posters";
import { theme } from "../lib/theme";
import NoticeTitle from "./NoticeTitle";

// The whole ticket opens its poster's details.
function Ticket({ poster, onOpen })
{
	const { event } = poster;
	return (
		<div style={theme(poster.seed)} className="ticket relative grid grid-cols-[minmax(0,1fr)_5.5rem] rounded-2xl bg-(--card) text-(--ink) transition-colors has-[>button:hover]:bg-(--a90)">
			<div className="@container min-w-0 p-4">
				<NoticeTitle as="p" text={event.title} fontId={poster.font} className="title-small" />
				<p className="text-sm text-(--soft-ink)">{[eventDate(event) || "Date to be announced", eventTime(event), event.location].filter(Boolean).join(", ")}</p>
			</div>
			<div className="flex flex-col items-center justify-center border-l border-dashed border-(--ink)/40" aria-hidden="true">
				<span className={`${event.start ? "text-5xl" : "text-2xl"} leading-none font-semibold tracking-[-0.05em]`}>{eventDay(event) || "TBA"}</span>
				<span className="text-sm font-medium">{eventWeekday(event)}</span>
			</div>
			<button type="button" onClick={onOpen} aria-label={`Details for ${event.title}`} className="absolute inset-0 rounded-none focus-visible:-outline-offset-6" />
		</div>
	);
}

export default Ticket;
