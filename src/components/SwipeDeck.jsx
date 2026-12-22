import { useRef, useState } from "react";
import gsap from "gsap";
import { Draggable } from "gsap/Draggable";
import { useGSAP } from "@gsap/react";
import ClubCard from "./ClubCard";

gsap.registerPlugin(useGSAP, Draggable);

const THRESHOLD = 90;
const SPOT =
{
	front: "z-30",
	left: "pointer-events-none z-10 -translate-x-4 -rotate-6 scale-95 brightness-95",
	right: "pointer-events-none z-20 translate-x-4 rotate-6 scale-95 brightness-95",
};

function SwipeDeck({ clubs, onChoice })
{
	const [done, setDone] = useState([]);
	const [index, setIndex] = useState(0);
	const [flipped, setFlipped] = useState(false);
	const card = useRef(null);
	const busy = useRef(false);
	const returning = useRef(null);

	const queue = clubs.filter((c) => !done.includes(c.id));
	const at = queue.length ? index % queue.length : 0;
	const club = queue[at];

	const spots = new Map();
	if (queue.length > 2) spots.set(queue[(at - 1 + queue.length) % queue.length].id, "left");
	if (queue.length > 1) spots.set(queue[(at + 1) % queue.length].id, "right");
	if (club) spots.set(club.id, "front");

	const goTo = (i) =>
	{
		setFlipped(false);
		setIndex(i);
	};

	const reset = () => gsap.to(card.current, { x: 0, y: 0, rotation: 0, duration: 0.3, ease: "power3.out" });

	const swipe = (direction) =>
	{
		if (busy.current || !club) return;

		const vertical = direction === "up" || direction === "down";

		if (!vertical && queue.length < 2) return reset();

		busy.current = true;

		const sign = direction === "left" || direction === "up" ? -1 : 1;

		gsap.to(card.current,
		{
			x: vertical ? 0 : sign * 320,
			y: vertical ? sign * 800 : 0,
			opacity: vertical ? 0 : 1,
			duration: 0.3,
			ease: "none",
			onComplete: () =>
			{
				busy.current = false;

				if (vertical)
				{
					onChoice?.(club, direction === "up");
					setDone((ids) => [...ids, club.id]);
					goTo(at % queue.length);
					return;
				}

				const el = card.current;

				returning.current = {
					el,
					x: gsap.getProperty(el, "x"),
					rotation: gsap.getProperty(el, "rotation"),
				};

				const step = direction === "left" ? 1 : -1;
				goTo((at + step + queue.length) % queue.length);
			},
		});
	};

	useGSAP(() =>
	{
		if (!card.current || flipped) return;

		Draggable.create(card.current,
		{
			type: "x,y",
			lockAxis: true,
			dragClickables: false,
			onDrag()
			{
				gsap.set(this.target, { rotation: this.x / 20 });
			},
			onDragEnd()
			{
				const { x, y } = this;
				if (Math.max(Math.abs(x), Math.abs(y)) < THRESHOLD) return reset();
				if (Math.abs(x) > Math.abs(y)) swipe(x < 0 ? "left" : "right");
				else swipe(y < 0 ? "up" : "down");
			},
		});
	}, { dependencies: [club?.id, flipped, queue.length], revertOnUpdate: true });

	useGSAP(() =>
	{
		if (!returning.current) return;
		const { el, x, rotation } = returning.current;
		returning.current = null;
		gsap.fromTo(el, { x, rotation }, { x: 0, y: 0, rotation: 0, duration: 0.5, ease: "power3.out", clearProps: "all" });
	}, { dependencies: [club?.id] });

	if (!club) return <p className="m-auto text-[#1F2421]/70">You're all caught up.</p>;

	return (
		<div className="flex h-full flex-col items-center gap-4">
			<div className="relative my-auto min-h-0 w-full max-w-xs flex-1 max-h-[620px]">
				{queue.filter((item) => spots.has(item.id)).map((item) =>
				{
					const spot = spots.get(item.id);
					const isFront = spot === "front";
					return (
						<div
							key={item.id}
							ref={(el) => { if (el) el.inert = !isFront; }}
							className={`absolute inset-0 isolate transition-[translate,rotate,scale,transform,filter,opacity] duration-500 ease-out starting:opacity-0 motion-reduce:transition-none ${SPOT[spot]}`}
						>
							<div ref={isFront ? card : null} className="h-full">
								<ClubCard club={item} flipped={isFront && flipped} onFlip={() => setFlipped(!flipped)} />
							</div>
						</div>
					);
				})}
			</div>
		</div>
	);
}

export default SwipeDeck;
