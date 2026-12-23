import { useLayoutEffect, useRef } from "react";
import { ArrowUp, Square } from "lucide-react";

// Matches the per-message limit enforced by the assistant API.
const MAX_LENGTH = 4000;
const COUNTER_FROM = 3500;

// Keeps the textarea focused (and the phone keyboard open) when a button is tapped.
const keepFocus = (e) => e.preventDefault();

function ChatInput({ value, onChange, onSend, onStop, busy, suggestions = [] })
{
	const input = useRef(null);
	const canSend = !busy && value.trim() !== "";

	useLayoutEffect(() =>
	{
		input.current.style.height = "auto";
		input.current.style.height = `${input.current.scrollHeight}px`;
	}, [value]);

	const onKeyDown = (e) =>
	{
		if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
		// Touch keyboards have no Shift+Enter, so Enter adds a line there.
		if (matchMedia("(pointer: coarse)").matches) return;
		e.preventDefault();
		if (canSend) onSend(value.trim());
	};

	return (
		<div className="flex flex-col gap-3 p-3">
			{suggestions.length > 0 && (
				<div className="flex flex-wrap justify-center gap-2">
					{suggestions.map((suggestion) => (
						<button
							key={suggestion}
							type="button"
							onClick={() => onSend(suggestion)}
							disabled={busy}
							className="min-h-11 rounded-full border border-(--line) bg-(--surface) px-4 text-sm transition-colors hover:bg-(--tonal)"
						>
							{suggestion}
						</button>
					))}
				</div>
			)}

			<div
				onClick={() => input.current.focus()}
				className="cursor-text rounded-3xl border border-(--line) bg-(--surface) p-2 focus-within:ring-2 focus-within:ring-(--accent)"
			>
				<textarea
					ref={input}
					rows={1}
					value={value}
					maxLength={MAX_LENGTH}
					onChange={(e) => onChange(e.target.value)}
					onKeyDown={onKeyDown}
					placeholder="Ask about clubs or events"
					aria-label="Message"
					className="block max-h-40 w-full resize-none overflow-y-auto bg-transparent px-3 pt-2 pb-1 outline-none! placeholder:text-(--soft-ink)"
				/>
				<div className="flex items-center justify-end gap-3">
					{value.length >= COUNTER_FROM && (
						<span className="text-xs tabular-nums text-(--soft-ink)">
							{value.length}/{MAX_LENGTH}
						</span>
					)}
					{busy ? (
						<button
							type="button"
							onPointerDown={keepFocus}
							onClick={onStop}
							aria-label="Stop reply"
							className="grid size-11 place-items-center rounded-full bg-(--accent) text-(--on-accent) active:scale-95"
						>
							<Square size={14} fill="currentColor" />
						</button>
					) : (
						<button
							type="button"
							onPointerDown={keepFocus}
							onClick={() => onSend(value.trim())}
							disabled={!canSend}
							aria-label="Send message"
							className="grid size-11 place-items-center rounded-full bg-(--accent) text-(--on-accent) transition active:scale-95 disabled:bg-(--surface-high) disabled:text-(--ink)/45"
						>
							<ArrowUp size={20} />
						</button>
					)}
				</div>
			</div>
		</div>
	);
}

export default ChatInput;
