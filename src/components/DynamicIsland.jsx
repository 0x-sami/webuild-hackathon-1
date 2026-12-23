import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { reducedMotion } from "../lib/motion";
import ChatWindow from "./ChatWindow";

gsap.registerPlugin(useGSAP);

const CLIP = "inset(0 calc((1 - var(--p)) * (50% - 58px)) calc((1 - var(--p)) * (100% - 44px)) round calc((1 - var(--p)) * 8px + var(--p) * 20px))";

function DynamicIsland({ greeting = "Ask Lea", onSend })
{
	const [open, setOpen] = useState(false);
	const island = useRef(null);
	const chat = useRef(null);

	useEffect(() =>
	{
		const onKey = (e) => e.key === "Escape" && setOpen(false);
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);

	useGSAP(() =>
	{
		const reduced = reducedMotion();
		chat.current.inert = !open;

		gsap.to(island.current,
		{
			"--p": open ? 1 : 0,
			duration: reduced ? 0 : open ? 0.7 : 0.5,
			ease: "power4.out",
			overwrite: true,
		});
		gsap.to(chat.current,
		{
			autoAlpha: open ? 1 : 0,
			y: open ? 0 : -12,
			duration: reduced ? 0 : open ? 0.35 : 0.15,
			delay: reduced || !open ? 0 : 0.1,
			overwrite: true,
		});
	}, { dependencies: [open] });

	return (
		<div
			ref={island}
			data-chat
			style={{ "--p": 0, clipPath: CLIP }}
			className="absolute top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 z-40 h-[min(100dvh-1.5rem,720px)] w-[min(100%-1.5rem,440px)] -translate-x-1/2 overflow-hidden rounded-3xl bg-(--surface) text-(--ink)"
		>
			<div ref={chat} className="invisible h-full rounded-3xl border border-(--line) opacity-0">
				<ChatWindow onClose={() => setOpen(false)} onSend={onSend} />
			</div>

			{!open && (
				<button
					type="button"
					onClick={() => setOpen(true)}
					aria-label="Open chat"
					className="absolute inset-x-0 top-0 mx-auto flex h-11 w-29 bg-(--bg) items-center justify-center gap-2 text-sm font-semibold focus-visible:-outline-offset-4"
				>
					<span className="size-2.5 rounded-full bg-(--accent) transition-colors duration-150" />
					{greeting}
				</button>
			)}
		</div>
	);
}

export default DynamicIsland;
