import { useState } from "react";
import { ArrowUp } from "lucide-react";

function ChatInput({ onSend, disabled })
{
	const [text, setText] = useState("");

	const submit = () =>
	{
		if (!text.trim() || disabled) return;
		onSend(text.trim());
		setText("");
	};

	return (
		<div className="m-3 flex items-end gap-2 rounded-[28px] bg-[#2E2E2E] p-1.5 text-[#E9E5DD]">
			<textarea
				rows={1}
				value={text}
				onChange={(e) => setText(e.target.value)}
				onKeyDown={(e) =>
				{
					if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
					e.preventDefault();
					submit();
				}}
				placeholder="Type a message"
				aria-label="Message"
				className="field-sizing-content max-h-32 min-w-0 flex-1 resize-none bg-transparent px-4 py-2.5 outline-none placeholder:text-[#E9E5DD]/50"
			/>
			<button
				type="button"
				onClick={submit}
				disabled={disabled || !text.trim()}
				aria-label="Send message"
				className="rounded-full bg-[#E9E5DD] p-3 text-[#2E2E2E] disabled:bg-[#4A4A4A] disabled:text-[#E9E5DD]/50"
			>
				<ArrowUp size={18} />
			</button>
		</div>
	);
}

export default ChatInput;
