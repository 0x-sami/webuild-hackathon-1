import { useEffect, useRef } from "react";

function MessageList({ messages })
{
	const list = useRef(null);

	useEffect(() =>
	{
		list.current.scrollTop = list.current.scrollHeight;
	}, [messages]);

	return (
		<div ref={list} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5">
			{messages.length === 0 && (
				<h2 className="m-auto text-center text-2xl font-semibold">How can I help?</h2>
			)}
			{messages.map((m, i) => (
				<p
					key={i}
					className={`whitespace-pre-wrap ${m.role === "user"
						? "max-w-[85%] self-end rounded-3xl bg-[#2E2E2E] px-4 py-2.5 text-[#E9E5DD]"
						: "max-w-[85%] self-start rounded-3xl bg-white/60 px-4 py-2.5"}`}
				>
					{m.text}
				</p>
			))}
		</div>
	);
}

export default MessageList;
