import { useEffect, useRef, useSyncExternalStore } from "react";
import gsap from "gsap";

// Motion is off when the device asks for that or the user turned it off in Settings. The answer is kept
// on the root element, where index.css reads it too.
const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");
let allowed = true;
const applyMotion = () => { document.documentElement.dataset.motion = allowed && !lessMotion.matches ? "full" : "reduced"; };
lessMotion.addEventListener("change", applyMotion);
applyMotion();

export const allowMotion = (value) =>
{
	allowed = value;
	applyMotion();
};
export const reducedMotion = () => document.documentElement.dataset.motion === "reduced";

// Matches the `wide` variant in index.css: words and picture side by side.
const WIDE = "(min-width: 560px) and (min-aspect-ratio: 1/1)";
// Tailwind's `sm`.
const TWO_COLUMNS = "(min-width: 40rem)";
const mediaHook = (media) =>
{
	const watch = (onChange) =>
	{
		const query = matchMedia(media);
		query.addEventListener("change", onChange);
		return () => query.removeEventListener("change", onChange);
	};
	return () => useSyncExternalStore(watch, () => matchMedia(media).matches);
};
export const useWide = mediaHook(WIDE);
export const useTwoColumns = mediaHook(TWO_COLUMNS);

// One smoothed pointer for the whole app, in viewport pixels. Posters read it every frame.
// When nothing has moved for a while it drifts by itself, so touch screens see motion too.
const IDLE_AFTER = 2.5;
const target = { x: 0, y: 0 };
export const pointer = { x: 0, y: 0 };
let movedAt = -Infinity;

const now = () => performance.now() / 1000;

if (typeof window !== "undefined")
{
	target.x = pointer.x = innerWidth * 0.62;
	target.y = pointer.y = innerHeight * 0.4;

	const move = (e) =>
	{
		target.x = e.clientX;
		target.y = e.clientY;
		movedAt = now();
	};
	addEventListener("pointermove", move, { passive: true });
	addEventListener("pointerdown", move, { passive: true });

	gsap.ticker.add((time, delta) =>
	{
		if (reducedMotion()) return;
		if (now() - movedAt > IDLE_AFTER)
		{
			target.x = innerWidth * (0.5 + 0.36 * Math.sin(time * 0.55));
			target.y = innerHeight * (0.42 + 0.26 * Math.sin(time * 0.83 + 1));
		}
		const ease = 1 - Math.exp(-delta / 130);
		pointer.x += (target.x - pointer.x) * ease;
		pointer.y += (target.y - pointer.y) * ease;
	});
}

// Calls `draw(time)` on every frame while the element is on a visible poster, and once on mount.
// With reduced motion it only draws once.
export function useFrame(ref, draw)
{
	const latest = useRef(draw);
	useEffect(() => { latest.current = draw; });

	useEffect(() =>
	{
		latest.current(0);
		const tick = (time) =>
		{
			if (!ref.current || reducedMotion() || ref.current.closest("[data-asleep]")) return;
			latest.current(time);
		};
		gsap.ticker.add(tick);
		return () => gsap.ticker.remove(tick);
	}, [ref]);
}
