import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import ChatWindow from "./ChatWindow";

gsap.registerPlugin(useGSAP);

const CLIP = "inset(0 calc((1 - var(--p)) * (50% - 70px)) calc((1 - var(--p)) * (100% - 36px)) round calc(18px + var(--p) * 14px))";

function DynamicIsland({ greeting = "...", onSend })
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
		const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
		chat.current.inert = !open;

		gsap.to(island.current,
		{
			"--p": open ? 1 : 0,
			duration: reduced ? 0 : open ? 0.6 : 0.45,
			ease: "expo.out",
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
			style={{ "--p": 0, clipPath: CLIP }}
			className="absolute inset-3 z-20 overflow-hidden bg-[#E9E5DD] text-[#2E2E2E] font-['Figtree',sans-serif]"
		>
			<div ref={chat} className="invisible h-full opacity-0">
				<ChatWindow onClose={() => setOpen(false)} onSend={onSend} />
			</div>

			{!open && (
				<button
					type="button"
					onClick={() => setOpen(true)}
					aria-label="Open chat"
					className="absolute inset-x-0 top-0 h-9 text-sm font-medium"
				>
					{greeting}
				</button>
			)}
		</div>
	);
}

export default DynamicIsland;
