import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Check, X } from "lucide-react";
import { reducedMotion } from "../lib/motion";
import { eventDay } from "../lib/posters";
import { theme } from "../lib/theme";
import ChatWindow from "./ChatWindow";

gsap.registerPlugin(useGSAP);

// The island is one shape cut out of a box the size of the open chat. Only the cut-out changes.
const CLIP = "inset(0 calc(50% - var(--w) * 0.5px) calc(100% - var(--h) * 1px) round calc(var(--r) * 1px))";
const IDLE = { "--w": 104, "--h": 40, "--r": 8 };

function Notice({ notice: { text, saved, view }, poster, onOpen, onUndo, onView })
{
	if (!poster && view) return (
		<div className="flex h-full items-center gap-3 pr-2 pl-5">
			<p className="min-w-0 flex-1 truncate text-sm font-semibold">{text}</p>
			<button type="button" onClick={() => onView(view)} className="press h-9 shrink-0 bg-(--tonal) px-4 text-sm font-semibold text-(--on-tonal)">View</button>
		</div>
	);
	if (!poster) return <p className="flex h-full items-center justify-center px-5 text-center text-sm font-semibold">{text}</p>;
	const Icon = saved ? Check : X;
	return (
		<div className="flex h-full items-center gap-1 pr-2 pl-2.5">
			<button type="button" onClick={onOpen} aria-label={`Details for ${poster.event.title}`} className="flex h-full min-w-0 flex-1 items-center gap-3 text-left focus-visible:-outline-offset-8">
				<span style={theme(poster.seed)} className="grid size-11 shrink-0 place-items-center rounded-md bg-(--card) text-xl font-semibold tracking-[-0.05em] text-(--on-card)" aria-hidden="true">{eventDay(poster.event) || "?"}</span>
				<span className="min-w-0 leading-tight">
					<span className="flex items-center gap-1.5 font-semibold"><Icon size={16} strokeWidth={3} aria-hidden="true" />{saved ? "Ticket saved" : "Skipped"}</span>
					<span className="block truncate text-sm text-(--soft-ink)">{poster.event.title}</span>
				</span>
			</button>
			<button type="button" onClick={onUndo} className="press h-11 shrink-0 bg-(--tonal) px-4 text-sm font-semibold text-(--on-tonal)">Undo</button>
		</div>
	);
}

// Lea's button and chat, and where the app says what just happened. `notice` is { text }, with a `view` if there is a screen to open, or
// { saved } together with the poster it is about. `app` is what Lea's cards show, and `app.onGo` opens a screen.
function DynamicIsland({ greeting = "Ask Lea", onSend, app, notice, poster, onOpen, onUndo, onView })
{
	const [open, setOpen] = useState(false);
	// Keeps the last notice readable while the island closes over it.
	const [last, setLast] = useState(null);
	if (notice && notice !== last?.notice) setLast({ notice, poster });
	const island = useRef(null);
	const chat = useRef(null);
	const pill = useRef(null);
	const message = useRef(null);
	const mode = open ? "chat" : notice ? "notice" : "idle";

	useEffect(() =>
	{
		const onKey = (e) => e.key === "Escape" && setOpen(false);
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);

	useGSAP(() =>
	{
		const reduced = reducedMotion();
		const size = () =>
		{
			const { offsetWidth: width, offsetHeight: height } = island.current;
			if (mode === "chat") return { "--w": width, "--h": height, "--r": 12 };
			if (mode === "notice") return { "--w": Math.min(width, 360), "--h": poster ? 64 : 48, "--r": 12 };
			return IDLE;
		};
		const show = (el, visible) =>
		{
			el.inert = !visible;
			gsap.to(el, { autoAlpha: visible ? 1 : 0, scale: visible ? 1 : 0.9, duration: reduced ? 0 : visible ? 0.3 : 0.12, delay: reduced || !visible ? 0 : 0.12, overwrite: true });
		};
		gsap.to(island.current, {
			...size(),
			duration: reduced ? 0 : 0.6,
			ease: mode === "notice" ? "back.out(1.8)" : "expo.out",
			overwrite: true,
			onComplete: () => { if (mode === "idle") setLast(null); },
		});
		show(chat.current, mode === "chat");
		show(pill.current, mode === "idle");
		show(message.current, mode === "notice");
		// Gulps down whatever just landed in it.
		if (mode === "notice" && !reduced) gsap.fromTo(message.current.parentElement, { scaleY: 1.12, scaleX: 0.96 }, { scaleX: 1, scaleY: 1, duration: 0.9, ease: "elastic.out(1.1, 0.45)" });

		const onResize = () => gsap.set(island.current, size());
		addEventListener("resize", onResize);
		return () => removeEventListener("resize", onResize);
	}, { dependencies: [mode, notice] });

	return (
		<div className="island pointer-events-none absolute inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-40 origin-top">
			<div
				ref={island}
				data-chat
				style={{ ...IDLE, clipPath: CLIP }}
				className="pointer-events-auto relative mx-auto h-[min(100dvh-1.5rem,720px)] max-w-110 overflow-hidden bg-(--surface) text-(--ink)"
			>
				<div ref={chat} data-no-pull className="invisible h-full origin-top opacity-0">
					<ChatWindow onClose={() => setOpen(false)} onSend={onSend} app={{ ...app, onGo: (...place) => { setOpen(false); app.onGo(...place); } }} />
				</div>
				<div ref={message} role="status" className="invisible absolute inset-x-0 top-0 mx-auto max-w-90 opacity-0" style={{ height: last?.poster ? 64 : 48 }}>
					{last && <Notice {...last} onOpen={onOpen} onUndo={onUndo} onView={onView} />}
				</div>
				<button
					ref={pill}
					type="button"
					onClick={() => setOpen(true)}
					aria-label="Open chat"
					className="press absolute inset-x-0 top-0 mx-auto flex h-10 w-26 items-center justify-center rounded-xl bg-(--tertiary) text-sm text-(--on-tertiary) font-semibold focus-visible:-outline-offset-4"
				>
					{greeting}
				</button>
			</div>
		</div>
	);
}

export default DynamicIsland;
