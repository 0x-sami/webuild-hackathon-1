import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, X } from "lucide-react";

const LOOKS = {
	up: { icon: ArrowUp, done: Check, text: "I'm in" },
	down: { icon: ArrowDown, done: X, text: "Not for me" },
	left: { icon: ArrowRight, label: "Next poster" },
	right: { icon: ArrowLeft, label: "Previous poster" },
};
// Where each paper chad lands, in pixels.
const CHADS = Array.from({ length: 12 }, (_, i) =>
{
	const angle = (i / 12) * Math.PI * 2;
	const reach = 1 + (i % 3) * 0.3;
	return { "--dx": `${(Math.cos(angle) * 92 * reach).toFixed(0)}px`, "--dy": `${(Math.sin(angle) * 38 * reach).toFixed(0)}px`, "--turn": `${(i % 2 ? -1 : 1) * (90 + i * 20)}deg` };
});

// A button that sits where its swipe goes. The deck fills it (`--pull`, 0 to 1) while a card is pulled
// that way, and marks it `data-armed` once letting go counts. `done` changes each time it was used.
function DeckControl({ side, done, ref, className = "", ...props })
{
	const { icon, done: doneIcon, text, label } = LOOKS[side];
	const Icon = done && doneIcon ? doneIcon : icon;
	return (
		<button ref={ref} type="button" data-side={side} aria-label={label} className={`control relative z-30 h-11 ${text ? "min-w-38" : "w-11"} ${className}`} {...props}>
			<span key={done ?? "idle"} data-done={done ? side : undefined} className="control-face relative flex size-full items-center justify-center gap-2 overflow-hidden rounded-[inherit] border border-(--line) bg-(--surface) px-4 text-sm font-semibold whitespace-nowrap">
				<span className="control-fill absolute inset-0 bg-(--card)" />
				<Icon size={18} className="relative shrink-0" aria-hidden="true" />
				{text && <span className="relative">{text}</span>}
			</span>
			{done && side === "up" && CHADS.map((style, i) => <span key={`${done}-${i}`} style={style} className="chad" aria-hidden="true" />)}
		</button>
	);
}

export default DeckControl;
