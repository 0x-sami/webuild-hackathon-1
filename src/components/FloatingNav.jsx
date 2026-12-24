// A floating Material navigation bar: the active section has a block of colour behind its icon. Tabs are as wide as
// their label needs, so the longest fits on small phones.
function FloatingNav({ sections, active, onSelect })
{
	return (
		<div className="mx-auto flex max-w-136 rounded-3xl bg-(--surface-high) px-2 text-(--ink) shadow-lg shadow-black/10">
			<nav aria-label="Sections" className="flex min-w-0 flex-1">
				{sections.map(({ id, label, icon: Icon }) => (
					<button
						key={id}
						type="button"
						data-section={id}
						onClick={() => onSelect(id)}
						aria-current={active === id ? "page" : undefined}
						className={`group flex h-16 min-w-0 flex-auto flex-col items-center justify-center gap-1 rounded-3xl whitespace-nowrap text-xs font-semibold ${sections.length > 5 ? "max-[420px]:text-[0.625rem]" : "max-[359px]:text-[0.625rem]"} focus-visible:-outline-offset-6 ${active === id ? "" : "text-(--soft-ink) hover:text-(--ink)"}`}
					>
						<span className={`press relative grid h-8 w-full max-w-14 place-items-center rounded-md ${active === id ? "text-(--on-tonal)" : ""}`}>
							{active === id && <span className="nav-pill absolute inset-0 rounded-md bg-(--tonal)" />}
							<Icon size={20} strokeWidth={2} className="relative" aria-hidden="true" />
						</span>
						{label}
					</button>
				))}
			</nav>
		</div>
	);
}

export default FloatingNav;
