import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import MessageList from "./MessageList";
import ChatInput from "./ChatInput";

const placeholderReply = async () => ({ assistantText: "...", widgets: [] });

const SUGGESTIONS = ["Help me find a club", "What events might I like?", "How do I join a club?"];

function ChatWindow({ onClose, onSend = placeholderReply, app })
{
	const [messages, setMessages] = useState([]);
	const [draft, setDraft] = useState("");
	const [busy, setBusy] = useState(false);
	// Why the question is being sent again, or null: "connection" or "service".
	const [retrying, setRetrying] = useState(null);
	const request = useRef(null);

	// Without a connection a question is sent until it gets through, but not after logging out.
	useEffect(() => () => request.current?.abort(), []);

	const send = async (text) =>
	{
		const history = [...messages, { role: "user", text }];
		const controller = new AbortController();
		request.current = controller;
		setMessages(history);
		setDraft("");
		setBusy(true);
		setRetrying(null);
		let reply;
		try
		{
			const { assistantText, widgets } = await onSend(
				// Error messages were never said by Lea.
				history.filter(({ failed }) => !failed).map(({ role, text, widgets }) => ({ role, content: text, widgets })),
				{ signal: controller.signal, onRetry: setRetrying },
			);
			reply = { text: assistantText, widgets };
		}
		catch (error)
		{
			reply = {
				failed: true,
				text: error instanceof Error
					? error.message
					: "Couldn't get a reply. Try sending again.",
			};
		}
		if (controller.signal.aborted) return;
		setMessages([...history, { role: "assistant", ...reply }]);
		setBusy(false);
	};

	// Takes back the unanswered message and returns it to the composer for editing.
	const stop = () =>
	{
		request.current.abort();
		const { text } = messages.at(-1);
		setMessages(messages.slice(0, -1));
		setDraft((current) => (current.trim() ? `${text}\n${current}` : text));
		setBusy(false);
	};

	return (
		<div className="flex h-full flex-col">
			<header className="flex justify-end p-3">
				<button type="button" onClick={onClose} aria-label="Close chat" className="press grid size-11 place-items-center bg-(--surface-high)">
					<X size={18} strokeWidth={1.5} />
				</button>
			</header>
			<MessageList messages={messages} busy={busy} retrying={retrying} app={app} />
			<ChatInput
				value={draft}
				onChange={setDraft}
				onSend={send}
				onStop={stop}
				busy={busy}
				suggestions={messages.length === 0 && !draft ? SUGGESTIONS : []}
			/>
		</div>
	);
}

export default ChatWindow;
