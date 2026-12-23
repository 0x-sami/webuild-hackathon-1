import { eventDate, eventDay, eventTime, eventWeekday } from "../lib/posters";
import { theme } from "../lib/theme";
import NoticeTitle from "./NoticeTitle";

// The whole ticket opens its poster's details. `action` sits on top of that, for a button of its own.
function Ticket({ poster, onOpen, action, className = "" })
{
	const { event } = poster;
	return (
		<div style={theme(poster.seed)} className={`ticket relative grid grid-cols-[minmax(0,1fr)_5.5rem] rounded-2xl bg-(--card) text-(--ink) transition-colors has-[>button:hover]:bg-(--a90) ${className}`}>
			<div className="@container min-w-0 p-4">
				<NoticeTitle as="p" text={event.title} fontId={poster.font} className="title-small" />
				<p className="text-sm text-(--soft-ink)">{eventDate(event)}, {eventTime(event)}, {event.location}</p>
				{action}
			</div>
			<div className="flex flex-col items-center justify-center border-l-2 border-dashed border-(--ink)" aria-hidden="true">
				<span className="text-5xl leading-none font-semibold tracking-[-0.05em]">{eventDay(event)}</span>
				<span className="text-sm font-medium">{eventWeekday(event)}</span>
			</div>
			<button type="button" onClick={onOpen} aria-label={`Details for ${event.title}`} className="absolute inset-0 rounded-none focus-visible:-outline-offset-6" />
		</div>
	);
}

export default Ticket;
