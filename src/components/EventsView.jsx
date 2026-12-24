import { eventDay, eventMonth, eventTime, eventWeekday } from "../lib/posters";
import { theme } from "../lib/theme";
import NoticeTitle from "./NoticeTitle";
import PosterCard from "./PosterCard";

// A timetable: one ruled row per event, with the same columns all the way down.
function EventsView({ posters, joined, onDetails })
{
	const months = Map.groupBy(
		// Events without a date go last.
		[...posters].sort((a, b) => !a.event.start - !b.event.start || a.event.start.localeCompare(b.event.start)),
		(poster) => eventMonth(poster.event) || "To be announced",
	);

	return (
		<div className="flex min-h-full flex-col pt-13 pb-26 wide:pt-0">
			{months.size === 0 && <p className="m-auto max-w-xs text-center text-lg">Nothing planned yet. New posters show up here by date.</p>}
			{[...months].map(([month, days]) => (
				<section key={month} className="flex flex-1 flex-col">
					<h2 className="display flex h-17 shrink-0 items-center border-b border-(--line) px-4 text-2xl wide:pr-22 wide:pl-8">{month}</h2>
					<ul className="flex flex-1 flex-col">
						{days.map((poster) => (
							<li key={poster.id} style={theme(poster.seed)} className="flex max-h-40 min-h-21 flex-1 border-b border-(--line)">
								<button
									type="button"
									onClick={() => onDetails(poster)}
									className="grid w-full rounded-none grid-cols-[4.5rem_minmax(0,1fr)_5rem] items-stretch bg-(--surface) text-left transition-colors hover:bg-(--tonal) focus-visible:-outline-offset-6 wide:grid-cols-[10rem_6rem_7rem_minmax(0,1fr)_12rem]"
								>
									<span className={`flex items-center border-r border-(--line) pl-4 leading-none font-semibold tracking-[-0.05em] tabular-nums wide:pl-8 ${poster.event.start ? "text-4xl wide:text-7xl short:text-4xl" : "text-xl wide:text-4xl"}`}>{eventDay(poster.event) || "TBA"}</span>
									<span className="hidden items-center border-r border-(--line) px-4 text-lg font-semibold wide:flex">{eventWeekday(poster.event)}</span>
									<span className="hidden items-center border-r border-(--line) px-4 text-lg font-semibold tabular-nums wide:flex">{eventTime(poster.event)}</span>
									<span className="@container flex min-w-0 flex-col justify-center px-3 wide:px-5">
										<NoticeTitle as="span" text={poster.event.title} fontId={poster.font} className="title-small" />
										<span className="block truncate text-sm wide:text-base">
											{joined.includes(poster.id) && <span className="mr-2 rounded-md bg-(--ink) px-1.5 py-0.5 text-sm font-semibold text-(--surface)">You're in</span>}
											<span className="wide:hidden">{[eventWeekday(poster.event), eventTime(poster.event)].filter(Boolean).join(" ")}{poster.event.start && ", "}</span>
											{poster.event.location || "Place to be announced"}
										</span>
									</span>
									<PosterCard poster={poster} still className="relative border-l border-(--line)" />
								</button>
							</li>
						))}
					</ul>
				</section>
			))}
		</div>
	);
}

export default EventsView;
