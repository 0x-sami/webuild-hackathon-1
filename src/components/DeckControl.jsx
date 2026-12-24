import { ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, X } from "lucide-react";

const LOOKS = {
	up: { icon: ArrowUp, done: Check, text: "I'm in" },
	down: { icon: ArrowDown, done: X, text: "Not for me" },
	left: { icon: ChevronRight, label: "Next poster" },
	right: { icon: ChevronLeft, label: "Previous poster" },
};
// Where each paper chad flies, in pixels.
const CHADS = Array.from({ length: 28 }, (_, i) =>
{
	const angle = (i / 28) * Math.PI * 2;
	const reach = 0.65 + ((i * 7) % 5) * 0.16;
	const size = 8 + ((i * 3) % 4) * 3;
	return {
		"--dx": `${(Math.cos(angle) * 230 * reach).toFixed(0)}px`,
		"--dy": `${(Math.sin(angle) * 110 * reach).toFixed(0)}px`,
		"--turn": `${(i % 2 ? -1 : 1) * (180 + i * 25)}deg`,
		width: size,
		height: size,
	};
});

// A hint like the ones in a game: quiet, and placed where its swipe goes. It is also the button for it.
// The deck sets `--pull` (0 to 1) while a card is pulled that way, and `data-armed` once letting go
// counts. `done` changes each time it was used.
function DeckControl({ side, done, ref, className = "", ...props })
{
	const { icon, done: doneIcon, text, label } = LOOKS[side];
	const Icon = done && doneIcon ? doneIcon : icon;
	return (
		<button ref={ref} type="button" data-side={side} aria-label={label} className={`control relative z-30 h-11 min-w-11 text-(--soft-ink) hover:text-(--ink) ${className}`} {...props}>
			<span key={done ?? "idle"} data-done={done ? side : undefined} className="flex size-full items-center justify-center gap-2 px-3 text-sm font-medium whitespace-nowrap">
				{text
					? <span className="control-key grid size-6 shrink-0 place-items-center rounded-md bg-(--tonal) text-(--on-tonal)"><Icon size={14} aria-hidden="true" /></span>
					: <Icon size={28} strokeWidth={1.75} className="chevron shrink-0" aria-hidden="true" />}
				{text}
			</span>
			{done && side === "up" && CHADS.map((style, i) => <span key={`${done}-${i}`} style={style} className="chad" aria-hidden="true" />)}
		</button>
	);
}

// The answer, stamped on the card itself while it is pulled up or down.
export function Stamps()
{
	return (
		<div className="pointer-events-none absolute inset-x-0 top-[24%] z-10 grid place-items-center *:col-start-1 *:row-start-1" aria-hidden="true">
			<span data-stamp="up" className="stamp"><Check strokeWidth={3.5} />I'm in</span>
			<span data-stamp="down" className="stamp"><X strokeWidth={3.5} />Not for me</span>
		</div>
	);
}

export default DeckControl;
