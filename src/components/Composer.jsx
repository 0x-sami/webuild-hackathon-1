import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { asPerson, useAccount } from "../lib/account";
import { sendMessage } from "../lib/community";
import { LIMITS } from "../lib/limits";
import PersonAvatar from "./PersonAvatar";

const COUNTER_FROM = 400;

// Keeps the textarea focused (and the phone keyboard open) when the button is tapped.
const keepFocus = (e) => e.preventDefault();

// Where people write, as themselves. `replyTo` is the message being answered.
function Composer({ room, placeholder, replyTo, onCancelReply, onSent })
{
	const { user } = useAccount();
	const input = useRef(null);
	const [text, setText] = useState("");
	const [error, setError] = useState(null);

	useLayoutEffect(() =>
	{
		input.current.style.height = "auto";
		input.current.style.height = `${input.current.scrollHeight}px`;
	}, [text]);

	useEffect(() => { if (replyTo) input.current.focus(); }, [replyTo]);

	// The box empties at once, so the next message can be typed while this one is on its way.
	const send = async () =>
	{
		const sending = text.trim();
		if (!sending) return;
		setText("");
		setError(null);
		try
		{
			const message = await sendMessage(room, sending, replyTo?.id);
			onSent?.(message);
		}
		catch (problem)
		{
			setError(problem.message);
			setText((now) => (now ? `${sending}\n${now}` : sending));
		}
	};

	const onKeyDown = (e) =>
	{
		if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
		// Touch keyboards have no Shift+Enter, so Enter adds a line there.
		if (matchMedia("(pointer: coarse)").matches) return;
		e.preventDefault();
		send();
	};

	return (
		<div>
			{error && <p role="alert" className="mb-2 text-sm font-semibold text-(--error)">{error}</p>}
			{replyTo && (
				<p className="mb-1.5 flex items-center justify-between gap-3 text-sm text-(--soft-ink)">
					<span className="min-w-0 truncate">Replying to <b className="font-semibold text-(--ink)">{replyTo.name}</b></span>
					<button type="button" onClick={onCancelReply} className="-my-2 h-9 shrink-0 px-2 font-semibold text-(--ink) underline underline-offset-4">Cancel</button>
				</p>
			)}
			<div className="flex items-end gap-2">
				<PersonAvatar person={asPerson(user)} className="size-12 text-sm" />
				<textarea ref={input} rows={1} value={text} maxLength={LIMITS.message} onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown} placeholder={placeholder} aria-label={placeholder} className="block max-h-32 min-h-12 min-w-0 flex-1 resize-none rounded-3xl bg-(--surface-high) px-4 py-3 leading-snug outline-none! placeholder:text-(--soft-ink) focus:ring-2 focus:ring-(--accent)" />
				<button type="button" onPointerDown={keepFocus} onClick={send} disabled={!text.trim()} aria-label="Post" className="press grid size-12 shrink-0 place-items-center bg-(--accent) text-(--on-accent) disabled:bg-(--surface-high) disabled:text-(--soft-ink)"><ArrowUp size={20} /></button>
			</div>
			{text.length >= COUNTER_FROM && <p className="mt-1 text-right text-sm tabular-nums text-(--soft-ink)">{text.length}/{LIMITS.message}</p>}
		</div>
	);
}

export default Composer;
