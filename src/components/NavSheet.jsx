import { useRef, useState } from "react";
import gsap from "gsap";
import { Draggable } from "gsap/Draggable";
import { useGSAP } from "@gsap/react";
import { House, MessagesSquare, Users } from "lucide-react";
import GooNav from "./GooNav";

gsap.registerPlugin(useGSAP, Draggable);

const SECTIONS = [
	{ id: "home", label: "Home", icon: House },
	{ id: "community", label: "Community", icon: MessagesSquare },
	{ id: "clubs", label: "Clubs", icon: Users },
];

const PEEK = 104;
const THRESHOLD = 60;

// Home is the content behind the sheet, so it shows when the sheet is closed.
// The other sections open in the sheet; dragging it up reopens the last one used.
function NavSheet({ children })
{
	const [section, setSection] = useState("community");
	const [open, setOpen] = useState(false);
	const active = open ? section : "home";

	const root = useRef(null);
	const home = useRef(null);
	const sheet = useRef(null);
	const pill = useRef(null);
	const panel = useRef(null);
	const isOpen = useRef(false);
	const snap = useRef(() => {});

	useGSAP(() =>
	{
		const closedY = () => sheet.current.offsetHeight - PEEK;

		snap.current = (next) =>
		{
			isOpen.current = next;
			setOpen(next);
			panel.current.inert = !next;
			home.current.inert = next;
			const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
			gsap.to(sheet.current,
			{
				y: next ? 0 : closedY(),
				duration: reduced ? 0 : 0.5,
				ease: "power3.out",
				overwrite: true,
			});
		};

		gsap.set(sheet.current, { y: closedY() });
		panel.current.inert = true;

		const [drag] = Draggable.create(sheet.current,
		{
			type: "y",
			zIndexBoost: false,
			trigger: pill.current,
			bounds: { minY: 0, maxY: closedY() },
			onPress()
			{
				gsap.killTweensOf(sheet.current);
				this.update();
			},
			onDragEnd()
			{
				const moved = this.y - this.startY;
				if (moved < -THRESHOLD) snap.current(true);
				else if (moved > THRESHOLD) snap.current(false);
				else snap.current(isOpen.current);
			},
			onClick: () => snap.current(!isOpen.current),
		});

		const observer = new ResizeObserver(() =>
		{
			drag.applyBounds({ minY: 0, maxY: closedY() });
			snap.current(isOpen.current);
		});
		observer.observe(root.current);
		return () => observer.disconnect();
	}, { scope: root });

	const tap = (id) =>
	{
		if (id !== "home") setSection(id);
		snap.current(id !== "home");
	};

	return (
		<div
			ref={root}
			className="relative isolate h-full overflow-hidden"
		>
			<div ref={home} className="isolate h-full">
				{children}
			</div>

			<div
				ref={sheet}
				className="absolute inset-x-0 bottom-0 top-12 flex flex-col rounded-t-4xl bg-[#E9E5DD] text-[#2E2E2E] font-sans"
			>
				<button
					ref={pill}
					type="button"
					aria-label="Toggle sections"
					aria-expanded={open}
					onClick={(e) => e.detail === 0 && snap.current(!isOpen.current)}
					className="flex h-8 shrink-0 touch-none items-center justify-center"
				>
					<span className="h-1.5 w-10 rounded-full bg-[#2E2E2E]/25" />
				</button>

				<div
					ref={panel}
					className="mb-18 flex-1 overflow-y-auto p-6"
				>
				</div>
			</div>

			<div className="absolute inset-x-0 bottom-0 flex h-18 items-center bg-[#E9E5DD] px-4 font-sans">
				<GooNav sections={SECTIONS} active={active} onSelect={tap} />
			</div>
		</div>
	);
}

export default NavSheet;
