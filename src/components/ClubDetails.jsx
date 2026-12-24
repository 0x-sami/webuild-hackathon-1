import { useEffect, useRef, useState } from "react";
import { Pencil, X } from "lucide-react";
import { eventDay, eventMonth, eventTime, eventWeekday } from "../lib/posters";
import { useRoom } from "../lib/community";
import { theme } from "../lib/theme";
import { HostList } from "./Hosts";
import { FILLED, LABEL, TONAL } from "./Poster";
import NoticeTitle from "./NoticeTitle";
import PosterCard from "./PosterCard";
import Threads from "./Threads";

export const SHEET = "sheet fixed inset-x-0 top-auto bottom-0 m-0 h-[94dvh] max-h-none w-full max-w-none overflow-hidden rounded-t-3xl bg-(--surface) p-0 text-(--ink) wide:inset-0 wide:m-auto wide:h-[min(100dvh-2rem,780px)] wide:w-[min(100%-2rem,1240px)] wide:rounded-3xl";
export const CLOSE = "press absolute top-4 right-4 z-10 grid size-12 place-items-center bg-(--tonal) text-(--on-tonal)";

export const CORNER = "press absolute top-1.5 right-2 z-10 grid size-11 place-items-center bg-(--tonal) text-(--on-tonal)";
const TABS = [["details", "Details"], ["threads", "Threads"]];

// Only on phones, where the comments have no room beside the details.
export function Tabs({ tab, onChange, comments })
{
	return (
		<div className="flex h-14 shrink-0 border-b border-(--line) pr-14 wide:hidden">
			{TABS.map(([id, label]) => (
				<button key={id} type="button" onClick={() => onChange(id)} aria-pressed={tab === id} className={`press relative flex-1 rounded-none font-semibold focus-visible:-outline-offset-6 after:absolute after:bottom-0 after:left-1/2 after:h-0.75 after:w-14 after:-translate-x-1/2 after:rounded-t-full ${tab === id ? "text-(--accent) after:bg-(--accent)" : "text-(--soft-ink)"}`}>
					{label}{id === "threads" && comments > 0 && ` (${comments})`}
				</button>
			))}
		</div>
	);
}

// Everything about a poster, with its comments alongside. On phones the two are tabs.
function ClubDetails({ poster, joined, canEdit, onToggle, onEdit, onClose })
{
	const dialog = useRef(null);
	// Keeps the last poster on screen while the sheet slides away.
	const [shown, setShown] = useState(poster);
	const [tab, setTab] = useState("details");
	if (poster && poster !== shown)
	{
		setShown(poster);
		if (poster.id !== shown?.id) setTab("details");
	}
	const open = poster !== null;
	const room = open ? `poster:${poster.id}` : null;
	const live = useRoom(room);

	useEffect(() =>
	{
		if (open) dialog.current.showModal();
		else dialog.current.close();
	}, [open]);

	return (
		<dialog
			ref={dialog}
			aria-label={shown?.event.title}
			onClose={onClose}
			onClick={(e) => e.target === dialog.current && onClose()}
			style={shown && theme(shown.seed)}
			className={SHEET}
		>
			{shown && (
				<div className="relative flex h-full flex-col wide:flex-row">
					<Tabs tab={tab} onChange={setTab} comments={live.messages.length} />
					<div className={`${tab === "details" ? "flex" : "hidden"} min-h-0 min-w-0 flex-1 flex-col min-[1100px]:flex-row wide:flex`}>
						<PosterCard key={shown.id} poster={shown} className="relative h-[30%] shrink-0 short:hidden min-[1100px]:h-auto min-[1100px]:w-[38%]" />
						<div className="flex min-h-0 min-w-0 flex-1 flex-col">
							<div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain p-5 wide:p-6 wide:pb-4">
								<p className="flex flex-none items-end gap-3 text-xl leading-tight font-medium">
									{shown.event.start ? (
										<>
											<span className="text-8xl leading-[0.8] font-semibold tracking-[-0.06em] tabular-nums wide:text-9xl wide:leading-[0.8]">{eventDay(shown.event)}</span>
											<span>{eventWeekday(shown.event)}<span className="block text-(--soft-ink)">{eventMonth(shown.event)}</span></span>
										</>
									) : <span className="text-2xl font-semibold">Date to be announced</span>}
								</p>
								<div className="@container flex-none">
									<NoticeTitle text={shown.event.title} fontId={shown.font} className="border-y border-(--line)" />
									<dl className="grid grid-cols-[1fr_2fr] border-b border-(--line) text-lg font-semibold">
										<div className="py-2"><dt className={`${LABEL} font-normal`}>Time</dt><dd>{eventTime(shown.event) || "TBA"}</dd></div>
										<div className="border-l border-(--line) py-2 pl-3"><dt className={`${LABEL} font-normal`}>Place</dt><dd>{shown.event.location || "To be announced"}</dd></div>
									</dl>
								</div>
								<div className="grid gap-5 leading-relaxed wrap-anywhere">
									<p className="whitespace-pre-line">{[shown.event.summary, shown.event.details].filter(Boolean).join(" ")}</p>
									<div>
										<h3 className="font-semibold">{shown.club.name}</h3>
										<p className="whitespace-pre-line">{[shown.club.description, shown.club.about].filter(Boolean).join(" ")}</p>
									</div>
								</div>
								{shown.hosts.length > 0 && (
									<section>
										<h3 className="mb-2 font-semibold">Who's behind it</h3>
										<HostList hosts={shown.hosts} />
									</section>
								)}
							</div>
							<div className="flex gap-2 p-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] wide:px-6 wide:pb-6">
								<button type="button" onClick={() => onToggle(shown)} className={`${joined ? TONAL : FILLED} flex-1 wide:flex-none wide:px-10`}>
									{joined ? "Give back my ticket" : "I'm in"}
								</button>
								{canEdit && (
									<button type="button" onClick={() => onEdit(shown)} className={TONAL}><Pencil size={18} aria-hidden="true" /> Edit</button>
								)}
							</div>
						</div>
					</div>
					<section aria-label="Threads" className={`${tab === "threads" ? "flex" : "hidden"} min-h-0 flex-1 flex-col wide:flex wide:w-[min(44%,24rem)] wide:flex-none wide:border-l wide:border-(--line)`}>
						<h3 className="hidden h-14 shrink-0 items-center gap-2 border-b border-(--line) px-4 text-lg font-semibold wide:flex">
							Threads {live.messages.length > 0 && <span className="font-normal text-(--soft-ink)">{live.messages.length}</span>}
						</h3>
						<Threads key={shown.id} room={`poster:${shown.id}`} live={live} />
					</section>
					<button type="button" onClick={onClose} aria-label="Close details" className={CORNER}><X size={22} /></button>
				</div>
			)}
		</dialog>
	);
}

export default ClubDetails;
