import { useEffect, useRef } from "react";
import { RefreshCw } from "lucide-react";

// How far to pull, in pixels, and how far the icon follows.
const ENOUGH = 90;
const FURTHEST = 130;

// Pulling a page down from its top reloads the app. Browsers only do this themselves for pages that scroll as a
// whole, and here every page scrolls on its own. `scroller` is a ref to the element that does.
function PullToRefresh({ scroller })
{
	const icon = useRef(null);

	useEffect(() =>
	{
		const page = scroller.current;
		let start = null;
		let pulled = 0;

		const show = (distance) =>
		{
			pulled = distance;
			const { style } = icon.current;
			style.transform = `translateY(${Math.min(distance, FURTHEST)}px) rotate(${distance * 2}deg)`;
			style.opacity = Math.min(1, distance / ENOUGH);
			icon.current.dataset.ready = distance >= ENOUGH;
		};
		const stop = () =>
		{
			start = null;
			if (pulled > 0) show(0);
		};
		// Something scrolled down inside the page has to come back up first. Forms on top of it are not part of it.
		const atTop = (element) =>
		{
			if (element.closest("dialog")) return false;
			for (let at = element; at && at !== page.parentElement; at = at.parentElement) if (at.scrollTop > 0) return false;
			return true;
		};
		const onStart = ({ touches, target }) =>
		{
			stop();
			if (touches.length === 1 && atTop(target)) start = { x: touches[0].clientX, y: touches[0].clientY };
		};
		const onMove = ({ touches, target }) =>
		{
			if (!start) return;
			const down = touches[0].clientY - start.y;
			const across = Math.abs(touches[0].clientX - start.x);
			if (touches.length > 1 || !atTop(target) || (pulled === 0 && across > Math.abs(down))) return stop();
			show(Math.max(0, down));
		};
		const onEnd = () =>
		{
			if (start && pulled >= ENOUGH) return location.reload();
			stop();
		};

		const events = { touchstart: onStart, touchmove: onMove, touchend: onEnd, touchcancel: stop };
		for (const [name, listener] of Object.entries(events)) page.addEventListener(name, listener, { passive: true });
		return () => { for (const [name, listener] of Object.entries(events)) page.removeEventListener(name, listener); };
	}, [scroller]);

	return (
		<div className="pointer-events-none absolute inset-x-0 -top-12 z-50 flex justify-center" aria-hidden="true">
			<span ref={icon} className="grid size-11 place-items-center rounded-full bg-(--surface-high) text-(--ink) opacity-0 shadow-md data-[ready=true]:bg-(--accent) data-[ready=true]:text-(--on-accent)"><RefreshCw size={20} /></span>
		</div>
	);
}

export default PullToRefresh;
