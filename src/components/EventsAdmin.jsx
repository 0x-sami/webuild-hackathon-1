import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { eventFullDate, eventTime } from "../lib/posters";
import { changeEvent, deleteEvent, loadClubs } from "../lib/sparklers";
import { theme } from "../lib/theme";
import PosterCard from "./PosterCard";
import PosterEditor from "./PosterEditor";

// Every club's events, by date, for Sparklers to correct or take down. Those without a date go last.
function EventsAdmin()
{
	const [data, setData] = useState(null);
	const [editing, setEditing] = useState(null);
	const [error, setError] = useState(null);
	const show = (next) => { setData(next); setEditing(null); setError(null); };
	const fail = (problem) => setError(problem.message);

	useEffect(() => { loadClubs().then(show, fail); }, []);

	const events = [...(data?.posters ?? [])].sort((a, b) => !a.event.start - !b.event.start || a.event.start.localeCompare(b.event.start));

	return (
		<>
			<h2 className="display text-4xl wide:text-6xl">Events</h2>
			<p className="mt-3 max-w-lg text-lg">Change or delete any club's event. Everyone sees the change right away.</p>
			{error && <p role="alert" className="mt-4 font-semibold text-(--error)">{error}</p>}
			{data && events.length === 0 && <p className="mt-8 text-(--soft-ink)">No events yet.</p>}
			<ul aria-label="All events" className="mt-8 grid gap-1">
				{events.map((poster) => (
					<li key={poster.id} style={theme(poster.seed)} className="flex items-center gap-3 overflow-hidden rounded-xl bg-(--surface-high) pr-2 text-(--ink)">
						<PosterCard poster={poster} still className="relative size-18 shrink-0" />
						<span className="min-w-0 flex-1 leading-snug">
							<span className="block truncate font-semibold">{poster.event.title}</span>
							<span className="block truncate text-sm text-(--soft-ink)">{[poster.club.name, eventFullDate(poster.event) || "Date TBA", eventTime(poster.event)].filter(Boolean).join(", ")}</span>
						</span>
						<button type="button" onClick={() => setEditing(poster)} aria-label={`Edit ${poster.event.title}`} className="press flex h-11 shrink-0 items-center gap-2 px-3 text-sm font-semibold"><Pencil size={16} aria-hidden="true" /> Edit</button>
					</li>
				))}
			</ul>
			{editing && (
				<PosterEditor
					key={editing.id}
					poster={editing}
					isNew={false}
					club={editing.club.name}
					members={data.members}
					onSave={async (poster) => show(await changeEvent(poster))}
					onDelete={({ id }) => { setEditing(null); deleteEvent(id).then(show, fail); }}
					onClose={() => setEditing(null)}
				/>
			)}
		</>
	);
}

export default EventsAdmin;
