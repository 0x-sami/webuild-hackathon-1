import { ChevronRight, Pencil } from "lucide-react";
import { eventDay, eventLongWeekday, eventMonth, eventTime, eventWeekday } from "../lib/posters";
import { theme } from "../lib/theme";
import { HostStrip } from "./Hosts";
import NoticeTitle from "./NoticeTitle";
import PosterCard from "./PosterCard";

const BUTTON = "press flex h-14 items-center justify-center gap-2 px-5 wide:px-6 font-semibold whitespace-nowrap";
export const FILLED = `${BUTTON} bg-(--accent) text-(--on-accent)`;
export const TONAL = `${BUTTON} bg-(--tonal) text-(--on-tonal)`;
// For what cannot be taken back.
export const DANGER = `${BUTTON} bg-(--error) text-(--on-error)`;
export const LABEL = "block text-sm text-(--soft-ink)";
export const FACE = "flex h-full flex-col overflow-hidden rounded-2xl bg-(--surface) text-(--ink) select-none";

// One card of the deck. All of it opens the details; the last row is the button that says so.
function Poster({ poster, canEdit, onDetails, onEdit })
{
	const { event } = poster;
	return (
		<article
			style={theme(poster.seed)}
			onClick={(e) => { if (!e.target.closest("button")) onDetails(); }}
			className={`${FACE} cursor-grab shadow-lg shadow-black/10 active:cursor-grabbing short:flex-row`}
		>
			<PosterCard poster={poster} className="relative min-h-0 flex-1">
				{canEdit && (
					<button type="button" onClick={onEdit} className="press absolute top-4 right-4 z-10 flex h-11 items-center gap-2 bg-(--tonal) px-4 text-sm font-semibold text-(--on-tonal)">
						<Pencil size={16} aria-hidden="true" /> Edit
					</button>
				)}
			</PosterCard>
			<div className="@container flex-none px-5 pt-1 short:flex short:min-w-0 short:flex-1 short:flex-col short:justify-center short:pt-0">
				<NoticeTitle text={event.title} fontId={poster.font} />
				<div className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-4 border-y border-(--line) py-2.5 leading-tight">
					{event.start ? (
						<>
							<span className="text-5xl leading-[0.85] font-semibold tracking-[-0.06em]">{eventDay(event)}</span>
							<p className="min-w-0"><span className="block font-semibold"><span className="@[16.5rem]:hidden">{eventWeekday(event)}</span><span className="hidden @[16.5rem]:inline">{eventLongWeekday(event)}</span></span><span className={`${LABEL} truncate`}>{eventMonth(event)}</span></p>
						</>
					) : <p className="col-span-2 font-semibold">Date TBA</p>}
					<p className="min-w-0"><span className="block font-semibold tabular-nums">{eventTime(event) || "Time TBA"}</span><span className={`${LABEL} truncate`}>{event.location || "Place TBA"}</span></p>
				</div>
				<button type="button" onClick={onDetails} aria-label={`Details for ${event.title}`} className="flex w-full items-center gap-2 py-3 text-left focus-visible:-outline-offset-2">
					<HostStrip poster={poster} />
					<ChevronRight size={20} className="shrink-0" aria-hidden="true" />
				</button>
			</div>
		</article>
	);
}

export default Poster;
