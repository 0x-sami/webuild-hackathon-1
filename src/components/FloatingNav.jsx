// One bar, divided by rules. Tabs are as wide as their label needs, so the longest fits on small phones.
function FloatingNav({ sections, active, onSelect })
{
	return (
		<div className="mx-auto flex max-w-136 overflow-hidden rounded-lg border border-(--line) bg-(--surface) text-(--ink)">
			<nav aria-label="Sections" className="flex min-w-0 flex-1">
				{sections.map(({ id, label, icon: Icon }) => (
					<button
						key={id}
						type="button"
						onClick={() => onSelect(id)}
						aria-current={active === id ? "page" : undefined}
						className={`press rounded-none flex h-15 min-w-0 flex-auto flex-col items-center justify-center gap-0.5 border-r border-(--line) last:border-r-0 whitespace-nowrap text-xs font-semibold max-[359px]:text-[0.625rem] focus-visible:-outline-offset-6 ${active === id ? "bg-(--tonal)" : "text-(--soft-ink) hover:text-(--ink)"}`}
					>
						<Icon size={20} strokeWidth={2} aria-hidden="true" />
						{label}
					</button>
				))}
			</nav>
		</div>
	);
}

export default FloatingNav;
