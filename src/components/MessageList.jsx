import { useCallback, useEffect, useRef } from "react";
import AssistantMessage, { TypingBubble } from "./AssistantMessage";
import ChatWidget from "./ChatWidget";

function MessageList({ messages, busy, retrying, app })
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
				<h2 className="display m-auto max-w-72 text-center text-5xl">What are you into?</h2>
			)}
			{messages.map((m, i) => (m.role === "user" ? (
				<p
					key={i}
					data-role="user"
					className="max-w-[85%] self-end rounded-3xl whitespace-pre-wrap bg-(--accent) px-4 py-2.5 text-(--on-accent) wrap-anywhere"
				>
					{m.text}
				</p>
			) : (
				<AssistantMessage key={i} text={m.text} onGrow={follow}>
					{m.widgets?.length > 0 && (
						<div className="appear flex w-[85%] shrink-0 flex-col items-start gap-2 self-start wrap-anywhere">
							{m.widgets.map((widget, j) => <ChatWidget key={j} widget={widget} app={app} />)}
						</div>
					)}
				</AssistantMessage>
			)))}
			{busy && <TypingBubble retrying={retrying} />}
		</div>
	);
}

export default MessageList;
