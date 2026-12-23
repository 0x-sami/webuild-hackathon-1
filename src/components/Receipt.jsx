import { eventDay } from "../lib/posters";
import { theme } from "../lib/theme";

// What just happened to a poster, with a way back. It drops in from the top edge, and opens the details.
function Receipt({ poster, text, onOpen, onUndo, ref })
{
	return (
		<div ref={ref} style={theme(poster.seed)} className="receipt pointer-events-auto grid h-14 grid-cols-[minmax(0,1fr)_auto] overflow-hidden rounded-xl border border-(--line) bg-(--surface) text-(--ink)">
			<button type="button" onClick={onOpen} className="grid min-w-0 grid-cols-[3.5rem_minmax(0,1fr)] rounded-none text-left focus-visible:-outline-offset-6">
				<span className="grid place-items-center border-r border-dashed border-(--ink)/40 bg-(--card) text-2xl font-semibold tracking-[-0.05em]" aria-hidden="true">{eventDay(poster.event)}</span>
				<span className="min-w-0 self-center pl-3 leading-tight"><b className="block font-semibold">{text}</b><span className="block truncate text-sm text-(--soft-ink)">{poster.event.title}</span></span>
			</button>
			<button type="button" onClick={onUndo} className="px-4 text-sm font-semibold underline underline-offset-4 focus-visible:-outline-offset-6">Undo</button>
		</div>
	);
}

export default Receipt;
