import { ArrowRight, ChevronRight } from "lucide-react";
import { isSameClub } from "../lib/clubs";
import { eventDate, eventTime } from "../lib/posters";
import { theme } from "../lib/theme";
import ClubBanner from "./ClubBanner";
import PosterCard from "./PosterCard";

// One slim row: a small picture, a title and a line or two of facts.
const CARD = "press flex w-full max-w-72 items-center gap-2.5 overflow-hidden rounded-xl border border-(--line) bg-(--surface) pr-2 text-left text-sm leading-tight text-(--ink) hover:bg-(--tonal) focus-visible:-outline-offset-4";
const TEXT = "min-w-0 flex-1 py-2";
const LINE = "mt-0.5 block truncate text-xs text-(--soft-ink)";

function EventCard({ id, posters, joined, onGo })
{
	const poster = posters.find((other) => other.id === id);
	if (!poster) return null;
	const { event, seed } = poster;
	return (
		<button type="button" onClick={() => onGo("event", id)} style={theme(seed)} className={CARD}>
			<PosterCard poster={poster} still className="relative w-12 shrink-0 self-stretch border-r border-(--line)" />
			<span className={TEXT}>
				<span className="block truncate font-semibold">{event.title}</span>
				<span className={LINE}>{[joined.includes(id) && "You're in", eventDate(event) || "Date to be announced", eventTime(event)].filter(Boolean).join(", ")}</span>
				<span className={LINE}>{event.location || "Place to be announced"}</span>
			</span>
			<ChevronRight size={16} className="shrink-0" aria-hidden="true" />
		</button>
	);
}

function ClubCard({ id, clubs, posters, onGo })
{
	const club = clubs.find((other) => other.club === id);
	if (!club) return null;
	const events = posters.filter((poster) => isSameClub(poster.club.name, id)).length;
	return (
		<button type="button" onClick={() => onGo("club", id)} style={theme(club.seed)} className={CARD}>
			<span className="w-20 shrink-0 self-stretch border-r border-(--line) *:aspect-auto *:h-full *:border-b-0"><ClubBanner key={club.banner} club={id} banner={club.banner} logo={club.logo} /></span>
			<span className={TEXT}>
				<span className="block truncate font-semibold">{id}</span>
				<span className={LINE}>{events === 0 ? "No events yet" : events === 1 ? "1 event" : `${events} events`}</span>
			</span>
			<ChevronRight size={16} className="shrink-0" aria-hidden="true" />
		</button>
	);
}

function LinkButton({ label, destination, id, onGo })
{
	return (
		<button type="button" onClick={() => onGo(destination, id)} className="press flex min-h-11 items-center gap-2 rounded-full bg-(--accent) px-5 py-2 text-left text-sm font-semibold text-(--on-accent)">
			{label}
			<ArrowRight size={16} className="shrink-0" aria-hidden="true" />
		</button>
	);
}

// The types are defined in assistant/response.js. Widgets only say what to show; the facts come from the app.
const RENDERERS = { event: EventCard, club: ClubCard, button: LinkButton };

// `app` is { clubs, posters, joined, onGo }.
function ChatWidget({ widget, app })
{
	const Renderer = RENDERERS[widget.type];
	return Renderer ? <Renderer {...widget} {...app} /> : null;
}

export default ChatWidget;
