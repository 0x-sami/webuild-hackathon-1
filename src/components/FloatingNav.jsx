import { Plus } from "lucide-react";

// One bar, divided by rules: the sections, then the button that adds a poster.
function FloatingNav({ sections, active, onSelect, onCreate })
{
	return (
		<div className="mx-auto flex max-w-136 overflow-hidden rounded-lg border border-(--line) bg-(--surface) text-(--ink)">
			<nav aria-label="Sections" className="flex min-w-0 flex-1">
				{sections.map(({ id, label, icon: Icon, count }) => (
					<button
						key={id}
						type="button"
						onClick={() => onSelect(id)}
						data-section={id}
						aria-current={active === id ? "page" : undefined}
						className={`press relative rounded-none flex h-15 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 border-r border-(--line) text-xs font-semibold max-[359px]:text-[0.625rem] focus-visible:-outline-offset-6 ${active === id ? "bg-(--tonal)" : "text-(--soft-ink) hover:text-(--ink)"}`}
					>
						<Icon size={20} strokeWidth={2} aria-hidden="true" />
						{label}
						{count > 0 && (
							<span key={count} className="count absolute top-1 left-[calc(50%+8px)] grid h-5 min-w-5 place-items-center rounded-full bg-(--card) px-0.5 text-xs leading-none font-bold text-(--ink)">
								{count}<span className="sr-only"> saved</span>
							</span>
						)}
					</button>
				))}
			</nav>
			<button type="button" onClick={onCreate} aria-label="New poster" className="press flex h-15 rounded-none min-w-15 items-center max-[359px]:min-w-11 justify-center gap-2 bg-(--ink) font-semibold text-(--surface) hover:bg-(--ink)/85 focus-visible:-outline-offset-6 wide:px-5">
				<Plus size={22} strokeWidth={2.5} aria-hidden="true" /> <span className="hidden wide:inline">New poster</span>
			</button>
		</div>
	);
}

export default FloatingNav;
