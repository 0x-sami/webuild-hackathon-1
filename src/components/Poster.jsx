import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pencil } from "lucide-react";
import { eventDate, eventDay, eventLongWeekday, eventMonth, eventTime } from "../lib/posters";
import { theme } from "../lib/theme";
import { HostStrip } from "./Hosts";
import NoticeTitle from "./NoticeTitle";
import PosterCard from "./PosterCard";

export const FILLED = "press flex h-14 items-center justify-center gap-2 border-2 border-(--ink) bg-(--ink) px-4 wide:px-6 font-semibold whitespace-nowrap text-(--surface) hover:bg-(--card) hover:text-(--ink)";
export const TONAL = "press flex h-14 items-center justify-center gap-2 border-2 border-(--ink) bg-(--surface) px-4 wide:px-5 font-semibold whitespace-nowrap text-(--ink) hover:bg-(--card)";
export const LABEL = "block text-sm text-(--soft-ink)";
const STEP = "press rounded-none grid size-10 place-items-center hover:bg-(--card) focus-visible:-outline-offset-4";

export const CARD = "absolute inset-x-0 top-17 bottom-[55%] border-y-2 border-(--ink) compact:bottom-[68%] wide:inset-y-0 wide:right-0 wide:left-auto wide:w-[46%] wide:border-y-0 wide:border-l-2";

export function PosterFrame({ seed, font, header, card, title, hero, children })
{
	return (
		<article style={theme(seed)} className="absolute inset-0 overflow-hidden bg-(--bg) text-(--ink) select-none">
			{card}
			<header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-17 items-center justify-between px-4 wide:px-8">
				<p className={`display text-xl ${header === undefined ? "" : "invisible wide:visible wide:pl-14"}`}>ClubHub</p>
				{header}
			</header>
			<div className="absolute inset-x-0 top-[45%] bottom-0 px-4 pt-4 pb-[calc(6.25rem+env(safe-area-inset-bottom))] compact:top-[32%] wide:top-0 wide:right-[46%] wide:px-8 wide:pt-17 wide:pb-28 short:pb-22">
				<div className="@container flex h-full flex-col">
					<div className="hidden min-h-0 flex-1 overflow-hidden wide:block short:hidden">{hero}</div>
					<NoticeTitle text={title} fontId={font} className="border-y-2 border-(--ink)" />
					{children}
				</div>
			</div>
		</article>
	);
}

// The date, as large as a wall calendar's. It is what people look for first on a notice.
function DateHero({ event })
{
	return (
		<p className="word-rise flex h-full items-center gap-[4cqw] [container-type:size]">
			<span className="text-[min(48cqw,92cqh)] leading-[0.8] font-semibold tracking-[-0.06em]">{eventDay(event)}</span>
			<span className="text-[clamp(1.25rem,4.6cqw,2.5rem)] leading-tight font-medium">
				{eventLongWeekday(event)}
				<span className="block text-(--soft-ink)">{eventMonth(event)}</span>
			</span>
		</p>
	);
}

function Poster({ poster, position, total, onGo, onDetails, onEdit })
{
	const { event } = poster;
	return (
		<PosterFrame
			seed={poster.seed}
			font={poster.font}
			title={event.title}
			hero={<DateHero event={event} />}
			card={(
				<PosterCard poster={poster} className={CARD}>
					{poster.mine && (
						<button type="button" onClick={onEdit} className="press absolute right-4 bottom-4 z-10 flex h-11 items-center gap-2 border-2 border-(--ink) bg-(--surface) px-4 text-sm font-semibold hover:bg-(--card) wide:top-20 wide:right-8 wide:bottom-auto">
							<Pencil size={16} aria-hidden="true" /> Edit
						</button>
					)}
				</PosterCard>
			)}
			header={total > 1 && (
				<div className="pointer-events-auto flex items-center overflow-hidden rounded-lg border-2 border-(--ink) bg-(--surface)">
					<button type="button" onClick={() => onGo("right")} aria-label="Previous poster" className={STEP}><ArrowLeft size={20} /></button>
					<span className="sr-only wide:not-sr-only wide:px-1! text-sm font-medium tabular-nums">{position}<span className="text-(--soft-ink)"> of {total}</span></span>
					<button type="button" onClick={() => onGo("left")} aria-label="Next poster" className={STEP}><ArrowRight size={20} /></button>
				</div>
			)}
		>
			<div className="word-cells grid flex-none grid-cols-[1.25fr_0.8fr_1.2fr] border-b-2 border-(--ink) leading-snug font-semibold wide:grid-cols-[0.6fr_1fr_1.8fr] short:grid-cols-[1fr_0.7fr_1fr]">
				<p className="min-w-0 py-2 pr-2 wide:hidden short:block"><span className={`${LABEL} font-normal`}>Date</span>{eventDate(event)}</p>
				<p className="min-w-0 border-l-2 border-(--ink) px-3 py-2 wide:border-l-0 wide:pl-0 short:border-l-2 short:pl-3"><span className={`${LABEL} font-normal`}>Time</span>{eventTime(event)}</p>
				<p className="min-w-0 border-l-2 border-(--ink) py-2 pl-3"><span className={`${LABEL} font-normal`}>Place</span><span className="line-clamp-2">{event.location}</span></p>
				<div className="col-span-3 min-w-0 border-t-2 border-(--ink) wide:col-span-1 wide:border-t-0 wide:border-l-2 short:hidden"><HostStrip poster={poster} onClick={onDetails} /></div>
			</div>
			<p className="line-clamp-2 min-h-0 flex-none py-3 leading-snug short:hidden compact:hidden wide:min-h-20 wide:py-4 wide:text-lg">{event.summary}</p>
			<div className="mt-auto flex flex-none gap-2">
				<button type="button" onClick={() => onGo("up")} className={`${FILLED} flex-1 wide:max-w-60`}>
					<ArrowUp size={20} aria-hidden="true" /> I'm in
				</button>
				<button type="button" onClick={onDetails} className={TONAL}>Details</button>
				<button type="button" onClick={() => onGo("down")} aria-label="Not for me" className={TONAL}>
					<ArrowDown size={20} aria-hidden="true" /> <span className="hidden min-[1100px]:inline short:hidden">Not for me</span>
				</button>
			</div>
		</PosterFrame>
	);
}

export default Poster;
