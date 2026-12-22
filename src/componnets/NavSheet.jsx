// npm i gsap @gsap/react lucide-react
import { useRef, useState } from "react";
import gsap from "gsap";
import { Draggable } from "gsap/Draggable";
import { useGSAP } from "@gsap/react";
import { Home, Search, Bell, User } from "lucide-react";

gsap.registerPlugin(useGSAP, Draggable);

const SECTIONS = [
{ id: "home", label: "Home", icon: Home, content: "Your feed" },
{ id: "search", label: "Search", icon: Search, content: "Search anything" },
{ id: "alerts", label: "Alerts", icon: Bell, content: "No new alerts" },
{ id: "profile", label: "Profile", icon: User, content: "Your account" },
];

const PEEK = 104;
const THRESHOLD = 60;

function NavSheet()
{
	const [active, setActive] = useState("home");
	const [open, setOpen] = useState(false);

	const root = useRef(null);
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
			const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
			gsap.to(sheet.current, {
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
			trigger: pill.current,
			bounds: { minY: 0, maxY: closedY() },
			onPress() {
			gsap.killTweensOf(sheet.current);
			this.update();
			},
			onDragEnd() {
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
	},
		{ scope: root }
	);

	const tap = (id) =>
	{
		const close = isOpen.current && id === active;
		setActive(id);
		snap.current(!close);
	};

	const current = SECTIONS.find((s) => s.id === active);

	return (
		<div
			ref={root}
			className="relative h-dvh overflow-hidden bg-slate-900"
		>
			<div
				ref={sheet}
				className="absolute inset-x-0 bottom-0 top-12 flex flex-col rounded-t-3xl bg-white"
			>
				<button
					ref={pill}
					type="button"
					aria-label="Toggle sections"
					aria-expanded={open}
					onClick={(e) => e.detail === 0 && snap.current(!isOpen.current)}
					className="flex h-8 shrink-0 touch-none items-center justify-center"
				>
					<span className="h-1.5 w-12 rounded-full bg-slate-300" />
				</button>

				<nav className="flex h-18 shrink-0 justify-around">
					{SECTIONS.map(({ id, label, icon: Icon }) => (
						<button
							key={id}
							type="button"
							onClick={() => tap(id)}
							aria-current={active === id ? "page" : undefined}
							className={`flex flex-col items-center justify-center gap-1 px-3 text-xs ${active === id ? "text-indigo-600" : "text-slate-500"}`}
						>
							<Icon size={24} />
							{label}
						</button>
					))}
				</nav>

				<div
					ref={panel}
					className="flex-1 overflow-y-auto p-6 text-slate-900"
				>
					<h2 className="text-xl font-semibold">{current.label}</h2>
					<p className="mt-2 text-slate-600">{current.content}</p>
				</div>
			</div>
		</div>
	);
}

export default NavSheet;