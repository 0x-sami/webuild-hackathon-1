import { useState } from "react";
import { X } from "lucide-react";
import MessageList from "./MessageList";
import ChatInput from "./ChatInput";

const placeholderReply = async () => "...";

function ChatWindow({ onClose, onSend = placeholderReply })
{
	const [messages, setMessages] = useState([]);
	const [busy, setBusy] = useState(false);

	const send = async (text) =>
	{
		const history = [...messages, { role: "user", text }];
		setMessages(history);
		setBusy(true);
		let reply;
		try
		{
			reply = await onSend(history);
		}
		catch
		{
			reply = "Couldn't get a reply. Try sending again.";
		}
		setMessages([...history, { role: "assistant", text: reply }]);
		setBusy(false);
	};

	return (
		<div className="flex h-full flex-col">
			<header className="flex justify-end p-3">
				<button type="button" onClick={onClose} aria-label="Close chat" className="rounded-full bg-[#2E2E2E] p-2 text-[#E9E5DD] hover:bg-[#4A4A4A]">
					<X size={18} strokeWidth={1.5} />
				</button>
			</header>
			<MessageList messages={messages} />
			<ChatInput onSend={send} disabled={busy} />
		</div>
	);
}

export default ChatWindow;
