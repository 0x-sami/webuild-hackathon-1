import { useEffect, useRef } from "react";
import { RefreshCw } from "lucide-react";

// How far to pull, in pixels, and how far the icon follows.
const ENOUGH = 90;
const FURTHEST = 130;
// Pulling here means something else: forms, what is being typed, the chat with Lea, and the bar at the bottom.
const NOT_HERE = "dialog, input, textarea, [data-no-pull], nav[aria-label=Sections]";

// Whether a finger landing on `element` at height `y` can pull the app down.
function canPull(element, y)
{
	if (element.closest(NOT_HERE)) return false;
	// Something scrolled down has to come back up first.
	for (let at = element; at; at = at.parentElement) if (at.scrollTop > 0) return false;
	const page = document.querySelector("[data-page]:not([inert])");
	if (page) return page.scrollTop <= 0;
	// On a poster, down is "Not for me", so there it has to start above the cards.
	const cards = document.querySelector(".deck-cards");
	return !cards || y < cards.getBoundingClientRect().top;
}

// Pulling down from the top reloads the app. Browsers only do this themselves for pages that scroll as a whole, and
// here every page scrolls on its own, inside an element with `data-page`.
function PullToRefresh()
{
	const icon = useRef(null);

	useEffect(() =>
	{
		let start = null;
		let pulled = 0;

		const show = (distance) =>
		{
			pulled = distance;
			const { style, dataset } = icon.current;
			style.transform = `translateY(${Math.min(distance, FURTHEST)}px) rotate(${distance * 2}deg)`;
			style.opacity = Math.min(1, distance / ENOUGH);
			dataset.ready = distance >= ENOUGH;
		};
		const stop = () =>
		{
			start = null;
			if (pulled > 0) show(0);
		};
		const onStart = ({ touches, target }) =>
		{
			stop();
			const [{ clientX: x, clientY: y }] = touches;
			if (touches.length === 1 && canPull(target, y)) start = { x, y, pulling: false };
		};
		const onMove = (e) =>
		{
			if (!start) return;
			if (e.touches.length > 1) return stop();
			const down = e.touches[0].clientY - start.y;
			const across = Math.abs(e.touches[0].clientX - start.x);
			if (!start.pulling)
			{
				if (Math.max(Math.abs(down), across) < 4) return;
				// The first movement decides: anything but down is scrolling or swiping.
				if (down <= across) return stop();
				start.pulling = true;
			}
			// Keeps Android from taking the gesture over, after which the page hardly hears of it.
			if (e.cancelable) e.preventDefault();
			show(Math.max(0, down));
		};
		const onEnd = () =>
		{
			if (start && pulled >= ENOUGH) return location.reload();
			stop();
		};

		const events = { touchstart: onStart, touchmove: onMove, touchend: onEnd, touchcancel: stop };
		for (const [name, listener] of Object.entries(events)) document.addEventListener(name, listener, { passive: name !== "touchmove" });
		return () => { for (const [name, listener] of Object.entries(events)) document.removeEventListener(name, listener); };
	}, []);

	return (
		<div className="pointer-events-none absolute inset-x-0 -top-12 z-50 flex justify-center" aria-hidden="true">
			<span ref={icon} className="grid size-11 place-items-center rounded-full bg-(--surface-high) text-(--ink) opacity-0 shadow-md data-[ready=true]:bg-(--accent) data-[ready=true]:text-(--on-accent)"><RefreshCw size={20} /></span>
		</div>
	);
}

export default PullToRefresh;
