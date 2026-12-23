import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft } from "lucide-react";
import { useAccount } from "../lib/account";
import { clock, deleteMessage, useRoom } from "../lib/community";
import Composer from "./Composer";
import PersonAvatar from "./PersonAvatar";

const SAME_RUN_MS = 5 * 60_000;
const NEAR = 80;

const day = (at) => new Date(at).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

// The discussion in one community.
function CommunityChat({ community: { room, name, banner }, onBack })
{
	const { user: me } = useAccount();
	const { messages, online, status } = useRoom(room);
	const list = useRef(null);
	const atEnd = useRef(true);
	const [behind, setBehind] = useState(false);
	const [error, setError] = useState(null);
	const last = messages.at(-1);

	const toEnd = () => { list.current.scrollTop = list.current.scrollHeight; };

	// Follows the conversation, unless someone has scrolled up to read.
	useLayoutEffect(() =>
	{
		if (!last) return;
		if (atEnd.current || last.author === me.id) toEnd();
		else setBehind(true);
	}, [last, me.id]);

	// The list gets shorter when the message box grows or a phone keyboard opens.
	useEffect(() =>
	{
		const observer = new ResizeObserver(() => { if (atEnd.current && list.current) toEnd(); });
		observer.observe(list.current);
		return () => observer.disconnect();
	}, []);

	const onScroll = () =>
	{
		const { scrollTop, scrollHeight, clientHeight } = list.current;
		atEnd.current = scrollHeight - scrollTop - clientHeight < NEAR;
		if (atEnd.current) setBehind(false);
	};

	return (
		<div className="flex h-full flex-col pt-13 pb-[calc(5.75rem+env(safe-area-inset-bottom))] wide:pt-0">
			<header className="flex h-17 shrink-0 items-center gap-2 border-b border-(--line) px-4 wide:pr-22 wide:pl-8 short:h-14">
				<button type="button" autoFocus onClick={onBack} aria-label="Back to communities" className="press -ml-2.5 grid size-11 shrink-0 place-items-center hover:bg-(--tonal)"><ArrowLeft size={22} aria-hidden="true" /></button>
				<div className="min-w-0 flex-1">
					<h2 className="display truncate py-0.5 text-2xl">{name}</h2>
					{banner && <p className="truncate text-sm leading-tight text-(--soft-ink)">Made by {name}</p>}
				</div>
				<p role="status" className="shrink-0 text-sm font-semibold">{status === "live" ? `${online} here now` : status === "offline" ? "Reconnecting…" : "Connecting…"}</p>
			</header>
			<div className="relative min-h-0 flex-1">
				<div ref={list} onScroll={onScroll} tabIndex={0} aria-label="Messages" className="h-full overflow-y-auto overscroll-contain bg-(--surface) px-4 focus-visible:-outline-offset-4">
					<ol className="mx-auto flex min-h-full max-w-3xl flex-col justify-end py-4">
						{status === "live" && messages.length === 0 && (
							<li className="m-auto max-w-64 text-center text-(--soft-ink)"><b className="block text-2xl font-semibold text-(--ink)">Say hello</b>Everyone on ClubHub can read and write here.</li>
						)}
						{messages.map((message, i) =>
						{
							const before = messages[i - 1];
							const newDay = !before || day(before.at) !== day(message.at);
							const first = newDay || before.author !== message.author || before.name !== message.name || message.at - before.at > SAME_RUN_MS;
							const mine = message.author === me.id;
							return (
								<li key={message.id} className={first ? "mt-4" : "mt-1"}>
									{newDay && <p className="mb-4 flex items-center gap-3 text-sm text-(--soft-ink) before:h-px before:flex-1 before:bg-(--line) after:h-px after:flex-1 after:bg-(--line)">{day(message.at)}</p>}
									<div className={`flex gap-3 ${mine ? "flex-row-reverse" : ""}`}>
										{!mine && (first ? <PersonAvatar person={message} className="size-10 text-xs" /> : <span className="w-10 shrink-0" />)}
										<div className={`flex max-w-[80%] min-w-0 flex-col ${mine ? "items-end" : "items-start"}`}>
											{first && <p className="mb-1 text-sm"><b className="font-semibold">{mine ? "You" : message.name}</b>{!mine && message.fullName && ` ${message.fullName}`} <span className="text-(--soft-ink)">{clock(message.at)}</span></p>}
											<div className={`flex items-center gap-1 ${mine ? "flex-row-reverse" : ""}`}>
												<p className={`min-w-0 rounded-xl border border-(--line) px-3.5 py-2 leading-snug whitespace-pre-line wrap-anywhere ${mine ? "bg-(--ink) text-(--surface)" : "bg-(--surface)"}`}>{message.text}</p>
												{mine && <button type="button" onClick={() => deleteMessage(message.id).then(() => setError(null), (problem) => setError(problem.message))} aria-label={`Delete "${message.text.slice(0, 40)}"`} className="h-9 shrink-0 px-2 text-sm font-semibold text-(--soft-ink) underline-offset-4 hover:text-(--ink) hover:underline">Delete</button>}
											</div>
										</div>
									</div>
								</li>
							);
						})}
					</ol>
				</div>
				{behind && (
					<button type="button" onClick={toEnd} className="press absolute inset-x-0 bottom-3 mx-auto flex h-11 w-fit items-center gap-2 border border-(--line) bg-(--card) px-4 text-sm font-semibold hover:bg-(--tonal)">
						<ArrowDown size={16} aria-hidden="true" /> New messages
					</button>
				)}
			</div>
			<div className="shrink-0 border-t border-(--line) px-4 py-3">
				<div className="mx-auto max-w-3xl">
					{error && <p role="alert" className="mb-2 text-sm font-semibold text-[#B3261E]">{error}</p>}
					<Composer room={room} placeholder={`Message ${name}`} />
				</div>
			</div>
		</div>
	);
}

export default CommunityChat;
