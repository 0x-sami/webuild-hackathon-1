import { useCallback, useEffect, useRef } from "react";
import AssistantMessage, { TypingBubble } from "./AssistantMessage";
import ChatWidget from "./ChatWidget";

function MessageList({ messages, busy, onAsk })
{
	const list = useRef(null);

	const following = useRef(true);

	// Keep the latest question in view so a long reply is read from its start.
	const follow = useCallback(() =>
	{
		if (!following.current) return;
		const question = [...list.current.querySelectorAll("[data-role=user]")].at(-1);
		if (!question) return;
		list.current.scrollTop += question.getBoundingClientRect().top - list.current.getBoundingClientRect().top;
	}, []);

	useEffect(() =>
	{
		following.current = true;
		follow();
	}, [messages, busy, follow]);

	// Once the reader scrolls, a reply that is still appearing must not pull them back.
	const stopFollowing = () => { following.current = false; };

	return (
		<div
			ref={list}
			onWheel={stopFollowing}
			onTouchMove={stopFollowing}
			onPointerDown={stopFollowing}
			className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5"
		>
			{messages.length === 0 && (
				<h2 className="m-auto text-center text-2xl font-semibold">How can I help?</h2>
			)}
			{messages.map((m, i) => (m.role === "user" ? (
				<p
					key={i}
					data-role="user"
					className="max-w-[85%] self-end whitespace-pre-wrap rounded-3xl bg-[#2E2E2E] px-4 py-2.5 text-[#E9E5DD] wrap-anywhere"
				>
					{m.text}
				</p>
			) : (
				<AssistantMessage key={i} text={m.text} onGrow={follow}>
					{m.widgets?.map((widget, j) => (
						<ChatWidget key={j} widget={widget} onAsk={onAsk} disabled={busy} />
					))}
				</AssistantMessage>
			)))}
			{busy && <TypingBubble />}
		</div>
	);
}

export default MessageList;
