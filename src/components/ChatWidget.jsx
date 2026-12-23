import { CalendarDays, MapPin, Users } from "lucide-react";

function Card({ title, description, meta = [], details, onAsk, disabled })
{
	return (
		<li className="flex flex-col gap-2 rounded-xl border border-(--line) p-4">
			<h3 className="font-semibold">{title}</h3>
			{meta.filter(({ text }) => text).map(({ icon: Icon, text }) => (
				<p key={text} className="flex items-center gap-2 text-sm text-(--soft-ink)">
					<Icon size={14} className="shrink-0" aria-hidden="true" />
					{text}
				</p>
			))}
			{description && <p className="text-sm">{description}</p>}
			{details && (
				<details className="text-sm">
					<summary className="flex min-h-11 cursor-pointer items-center font-medium underline underline-offset-4">Details</summary>
					<p className="whitespace-pre-line text-(--soft-ink)">{details}</p>
				</details>
			)}
			<button
				type="button"
				onClick={() => onAsk(`Tell me more about ${title}`)}
				disabled={disabled}
				aria-label={`Ask Lea about ${title}`}
				className="min-h-11 rounded-lg press bg-(--accent) px-4 text-sm font-semibold text-(--on-accent) disabled:opacity-50"
			>
				Ask Lea
			</button>
		</li>
	);
}

function ClubList({ clubs, ...props })
{
	return clubs.map((club) => <Card key={club.title} {...club} {...props} />);
}

function EventList({ events, ...props })
{
	return events.map(({ date, time, location, clubName, ...event }) => (
		<Card
			key={`${event.title} ${date} ${time}`}
			{...event}
			{...props}
			meta={[
				{ icon: CalendarDays, text: [date, time].filter(Boolean).join(", ") },
				{ icon: MapPin, text: location },
				{ icon: Users, text: clubName },
			]}
		/>
	));
}

// Names and payloads are defined by the widget schema in assistant/response.js.
const RENDERERS = { club_list: ClubList, event_list: EventList };

function ChatWidget({ widget, onAsk, disabled })
{
	const Renderer = RENDERERS[widget.name];
	if (!Renderer) return null;
	return (
		<ul className="flex w-[85%] shrink-0 flex-col gap-2 self-start wrap-anywhere">
			<Renderer {...widget.payload} onAsk={onAsk} disabled={disabled} />
		</ul>
	);
}

export default ChatWidget;
