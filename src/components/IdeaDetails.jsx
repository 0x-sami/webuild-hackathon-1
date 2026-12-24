import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { ago, useRoom } from "../lib/community";
import { photoUrl } from "../lib/photos";
import ClubBanner from "./ClubBanner";
import { CORNER, SHEET, Tabs } from "./ClubDetails";
import IdeaVotes from "./IdeaVotes";
import PersonAvatar from "./PersonAvatar";
import Threads from "./Threads";

const QUESTIONS = [["purpose", "What is the club for?"], ["need", "Why is the club needed?"], ["audience", "Who can join the club?"]];

export function IdeaAnswers({ idea })
{
	return (
		<dl className="mt-6 grid gap-5 border-t border-(--line) pt-5 leading-relaxed wrap-anywhere">
			{QUESTIONS.map(([key, question]) => <div key={key}><dt className="font-semibold">{question}</dt><dd className="whitespace-pre-line">{idea[key]}</dd></div>)}
		</dl>
	);
}

// Everything about an idea for a club, with its thread alongside. On phones the two are tabs. Until it is
// approved there is nothing to vote on or discuss.
function IdeaDetails({ idea, onClose })
{
	const dialog = useRef(null);
	// Keeps the last idea on screen while the sheet slides away.
	const [shown, setShown] = useState(idea);
	const [tab, setTab] = useState("details");
	if (idea && idea !== shown)
	{
		setShown(idea);
		if (idea.id !== shown?.id) setTab("details");
	}
	const open = idea !== null;
	const approved = shown?.status === "approved";
	const live = useRoom(open && approved ? `idea:${idea.id}` : null);

	useEffect(() =>
	{
		if (open) dialog.current.showModal();
		else dialog.current.close();
	}, [open]);

	return (
		<dialog ref={dialog} aria-label={shown?.name} onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()} className={SHEET}>
			{shown && (
				<div className="relative flex h-full flex-col wide:flex-row">
					{approved ? <Tabs tab={tab} onChange={setTab} comments={live.messages.length} /> : <div className="h-14 shrink-0 wide:hidden" />}
					<div className={`${tab === "details" || !approved ? "block" : "hidden"} min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-5 wide:block wide:p-6`}>
						<ClubBanner key={shown.banner} club={shown.name} banner={shown.banner} />
						<div className="mt-5 flex items-center gap-4">
							{shown.logo && <img src={photoUrl(shown.logo)} alt="" className="size-18 shrink-0 rounded-md object-cover" />}
							<h2 className="display min-w-0 text-3xl wrap-anywhere wide:text-5xl">{shown.name}</h2>
						</div>
						<div className="mt-5 flex flex-wrap items-center justify-between gap-4">
							<p className="flex items-center gap-3 text-sm"><PersonAvatar person={shown.author} className="size-9 text-xs" /><span><b className="font-semibold">{shown.author.name}</b> <span className="text-(--soft-ink)">{ago(shown.at)}</span></span></p>
							{approved ? <IdeaVotes idea={shown} /> : <p className="font-semibold">{shown.status === "pending" ? "Waiting for approval" : "Not approved"}</p>}
						</div>
						<IdeaAnswers idea={shown} />
					</div>
					{approved && (
						<section aria-label="Threads" className={`${tab === "threads" ? "flex" : "hidden"} min-h-0 flex-1 flex-col wide:flex wide:w-[min(44%,24rem)] wide:flex-none wide:border-l wide:border-(--line)`}>
							<h3 className="hidden h-14 shrink-0 items-center gap-2 border-b border-(--line) px-4 text-lg font-semibold wide:flex">
								Threads {live.messages.length > 0 && <span className="font-normal text-(--soft-ink)">{live.messages.length}</span>}
							</h3>
							<Threads key={shown.id} room={`idea:${shown.id}`} live={live} hint="Would you join? Say what you think." />
						</section>
					)}
					<button type="button" onClick={onClose} aria-label="Close idea" className={CORNER}><X size={22} /></button>
				</div>
			)}
		</dialog>
	);
}

export default IdeaDetails;
