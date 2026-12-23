import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

const GAP = 6;

function GooNav({ sections, active, onSelect })
{
	const root = useRef(null);
	const shown = useRef(false);
	const index = sections.findIndex((s) => s.id === active);
	const column = { width: `calc((100% - ${(sections.length - 1) * GAP}px) / ${sections.length})` };

	useGSAP(() =>
	{
		const movers = gsap.utils.toArray(".mover");
		if (index < 0)
		{
			shown.current = false;
			gsap.set(movers, { scale: 0 });
			return;
		}

		const position = { xPercent: index * 100, x: index * GAP };
		const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

		if (!shown.current) gsap.set(movers, position);
		shown.current = true;

		movers.forEach((el) =>
		{
			gsap.to(el,
			{
				...position,
				scale: 1,
				duration: reduced ? 0 : 0.5,
				ease: el.dataset.tail ? "power2.inOut" : "power3.out",
				overwrite: true,
				force3D: false,
			});
		});
	}, { scope: root, dependencies: [index] });

	return (
		<nav ref={root} className="relative flex w-full gap-1.5">
			<svg className="absolute h-0 w-0" aria-hidden="true">
				<filter id="goo" x="-30%" y="-50%" width="160%" height="200%">
					<feGaussianBlur in="SourceGraphic" stdDeviation="7" />
					<feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9" />
				</filter>
			</svg>

			<div className="absolute inset-0 filter-[url(#goo)] transform-[translateZ(0)]" aria-hidden="true">
				<div className="flex gap-1.5">
					{sections.map(({ id }) => (
						<span key={id} className="h-14 flex-1 rounded-full bg-[#2E2E2E]" />
					))}
				</div>
				<span className="mover absolute left-0 top-0 h-14" style={column}>
					<span className="block h-full rounded-full bg-[#2E2E2E]" />
				</span>
				<span data-tail="true" className="mover absolute left-0 top-0 h-14 p-2" style={column}>
					<span className="block h-full rounded-full bg-[#2E2E2E]" />
				</span>
			</div>

			<span className="mover absolute left-0 top-0 h-14 p-1" style={column}>
				<span className="block h-full rounded-full bg-[#4A4A4A]" />
			</span>

			{sections.map(({ id, label, icon: Icon }) => (
				<button
					key={id}
					type="button"
					onClick={() => onSelect(id)}
					aria-current={active === id ? "page" : undefined}
					className={`relative flex h-14 flex-1 flex-col items-center justify-center rounded-full text-[11px]! transition-colors ${active === id ? "text-[#E9E5DD]" : "text-[#E9E5DD]/50"}`}
				>
					<Icon size={20} strokeWidth={1.5} />
					{label}
				</button>
			))}
		</nav>
	);
}

export default GooNav;
