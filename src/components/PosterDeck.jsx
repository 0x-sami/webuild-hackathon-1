import { useEffect, useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import gsap from "gsap";
import { reducedMotion } from "../lib/motion";
import { DEFAULT_SEED } from "../lib/theme";
import Poster, { CARD, FILLED, PosterFrame } from "./Poster";
import { EmptyPicture } from "./PosterCard";

// Which way each move pushes the posters.
const PUSH = { left: ["xPercent", -1], right: ["xPercent", 1], up: ["yPercent", -1], down: ["yPercent", 1] };
const START = 8;
const COMMIT = 0.2;
const FLICK = 0.55;
const END = "end";
const KEYS = { ArrowLeft: "right", ArrowRight: "left", ArrowUp: "up", ArrowDown: "down" };
// The ring lies outside the poster, so it only shows as a rule along the seam while two are moving.
const LAYER = "absolute inset-0 ring-2 ring-(--ink)";

// Full-screen posters stacked on top of each other. Left and right browse; up says yes, down says no.
// Only the front poster and the one being revealed are visible; the rest are asleep.
function PosterDeck({ posters, currentId, empty, paused, onBrowse, onChoice, onDetails, onEdit, onCreate, onRestart })
{
	const root = useRef(null);
	const layers = useRef(new Map());
	const drag = useRef(null);
	const dragged = useRef(false);
	const tween = useRef(null);
	const wheelAt = useRef(0);

	const at = Math.max(0, posters.findIndex((poster) => poster.id === currentId));
	const front = posters[at]?.id ?? END;
	const next = posters.length > 1 ? posters[(at + 1) % posters.length].id : END;
	const previous = posters.length > 1 ? posters[(at - 1 + posters.length) % posters.length].id : END;

	// Only these are rendered, so a long list of posters costs no more than a short one.
	const near = new Set([front, next, previous]);

	const canGo = (side) => front !== END && (side === "up" || side === "down" || posters.length > 1);
	const beneath = (side) => (side === "right" ? previous : next);

	const wake = (...ids) => layers.current.forEach((el, id) =>
	{
		const awake = ids.includes(id);
		el.style.visibility = awake ? "visible" : "hidden";
		el.toggleAttribute("data-asleep", !awake);
	});

	// The last poster has no neighbours, so pulling it sideways reveals nothing, not even the end screen.
	const reveal = (side) => (canGo(side) ? wake(front, beneath(side)) : wake(front));

	// The front poster and the one coming in move as one strip, edge to edge. Positions are percentages,
	// so turning the phone or resizing the window halfway changes nothing.
	const apply = ({ side, t }) =>
	{
		const [axis, sign] = PUSH[side];
		gsap.set(layers.current.get(front), { xPercent: 0, yPercent: 0, [axis]: sign * t * 100 });
		if (canGo(side)) gsap.set(layers.current.get(beneath(side)), { xPercent: 0, yPercent: 0, [axis]: sign * (t - 1) * 100 });
	};

	// Starts a poster's entrance. Its words join in only if they were not already on show.
	const enter = (id, words) =>
	{
		const el = layers.current.get(id);
		el.dataset.stage = "enter";
		if (words) el.dataset.words = "enter";
	};

	useLayoutEffect(() =>
	{
		tween.current?.kill();
		tween.current = null;
		drag.current = null;
		layers.current.forEach((el, id) =>
		{
			gsap.set(el, { xPercent: 0, yPercent: 0 });
			el.inert = id !== front;
			if (id === front) return;
			el.dataset.stage = "wait";
			delete el.dataset.words;
		});
		// Already playing if it was swiped in; this is for the first poster and for jumps.
		if (layers.current.get(front).dataset.stage !== "enter") enter(front, true);
		wake(front);
	}, [front, posters]);

	const finish = (state, fromDrag) =>
	{
		const poster = posters[at];
		const target = beneath(state.side);
		// flushSync, so the next poster is in charge before any other input is handled.
		const commit = () => flushSync(() =>
		{
			if (state.side === "left" || state.side === "right") onBrowse(target);
			else onChoice(poster, state.side === "up", target === END ? null : target);
		});

		enter(target, !fromDrag);
		if (reducedMotion()) return commit();
		// The leaving poster holds its pose, so only the new one needs drawing.
		layers.current.get(front).setAttribute("data-asleep", "");
		tween.current = gsap.to(state,
		{
			t: 1,
			duration: fromDrag ? 0.5 : 0.65,
			ease: fromDrag ? "expo.out" : "expo.inOut",
			onUpdate: () => apply(state),
			onComplete: commit,
		});
	};

	const go = (side) =>
	{
		if (drag.current || !canGo(side)) return;
		wake(front, beneath(side));
		apply({ side, t: 0 });
		finish({ side, t: 0 }, false);
	};

	// New input never waits for a move to finish: the move jumps to its end and the input goes on from there.
	const settle = () => tween.current?.progress(1);

	const latestGo = useRef(go);
	useLayoutEffect(() => { latestGo.current = go; });
	const move = (side) =>
	{
		settle();
		latestGo.current(side);
	};
	const latestMove = useRef(move);
	useLayoutEffect(() => { latestMove.current = move; });

	useEffect(() =>
	{
		if (paused) return;
		const onKey = (e) =>
		{
			const side = KEYS[e.key];
			if (!side || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.("input, textarea, dialog, [data-chat]")) return;
			e.preventDefault();
			latestMove.current(side);
		};
		addEventListener("keydown", onKey);
		return () => removeEventListener("keydown", onKey);
	}, [paused]);

	const onPointerDown = (e) =>
	{
		dragged.current = false;
		if (drag.current || !e.isPrimary || e.button !== 0) return;
		settle();
		drag.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, side: null, t: 0 };
	};

	const onPointerMove = (e) =>
	{
		const state = drag.current;
		if (!state || front === END || e.pointerId !== state.pointer) return;
		const dx = e.clientX - state.x;
		const dy = e.clientY - state.y;

		if (!state.axis)
		{
			if (Math.hypot(dx, dy) < START) return;
			state.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
			dragged.current = true;
			root.current.setPointerCapture(e.pointerId);
		}

		const { width, height } = root.current.getBoundingClientRect();
		const horizontal = state.axis === "x";
		const moved = horizontal ? dx : dy;
		const side = horizontal ? (moved < 0 ? "left" : "right") : (moved < 0 ? "up" : "down");
		if (side !== state.side)
		{
			// Dragging back past the start swaps neighbours, so the old one is put away first.
			state.side = side;
			reveal(side);
		}
		const pulled = Math.abs(moved) / (horizontal ? width : height);
		// With nothing to browse to, the poster still gives a little and then springs back.
		state.t = canGo(side) ? Math.min(1, pulled) : Math.min(0.06, pulled * 0.15);
		apply(state);
	};

	const onPointerEnd = (e) =>
	{
		const state = drag.current;
		if (!state || e.pointerId !== state.pointer) return;
		drag.current = null;
		if (!state.axis) return;

		const moved = Math.abs(state.axis === "x" ? e.clientX - state.x : e.clientY - state.y);
		const flicked = moved > 30 && moved / Math.max(1, e.timeStamp - state.time) > FLICK;
		if (e.type === "pointerup" && canGo(state.side) && (state.t > COMMIT || flicked)) return finish(state, true);

		tween.current = gsap.to(state,
		{
			t: 0,
			duration: reducedMotion() ? 0 : 0.45,
			ease: "power3.out",
			onUpdate: () => apply(state),
			onComplete: () =>
			{
				tween.current = null;
				wake(front);
			},
		});
	};

	// One flick of a wheel or trackpad is one poster; the tail of the gesture is ignored.
	const onWheel = (e) =>
	{
		const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
		const quiet = e.timeStamp - wheelAt.current > 180;
		wheelAt.current = e.timeStamp;
		if (quiet && Math.abs(delta) > 3) move(delta > 0 ? "left" : "right");
	};

	const layer = (id) => (el) =>
	{
		if (!el) return;
		layers.current.set(id, el);
		return () => layers.current.delete(id);
	};

	return (
		<div
			ref={root}
			data-asleep={paused || undefined}
			onPointerDown={onPointerDown}
			onPointerMove={onPointerMove}
			onPointerUp={onPointerEnd}
			onPointerCancel={onPointerEnd}
			onWheel={onWheel}
			onClickCapture={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false; } }}
			className="absolute inset-0 touch-none overflow-hidden"
		>
			{posters.map((poster, i) => near.has(poster.id) && (
				<div key={poster.id} ref={layer(poster.id)} className={LAYER}>
					<Poster poster={poster} position={i + 1} total={posters.length} onGo={move} onDetails={() => onDetails(poster)} onEdit={() => onEdit(poster)} />
				</div>
			))}
			<div key={END} ref={layer(END)} className={LAYER}>
				<PosterFrame
					seed={DEFAULT_SEED}
					header={null}
					title={empty ? "Make the first poster" : "You're all caught up"}
					card={<div className={`${CARD} overflow-hidden bg-(--card)`}><EmptyPicture /></div>}
				>
					<p className="max-w-md py-4 text-lg leading-snug">
						{empty ? "Add a photo, pick a shape and a colour, and tell people when to come." : "You've been through every poster. Your tickets are under Clubs."}
					</p>
					<button type="button" onClick={empty ? onCreate : onRestart} className={`${FILLED} mt-auto w-fit`}>
						{empty ? "Create a poster" : "Look again"}
					</button>
				</PosterFrame>
			</div>
		</div>
	);
}

export default PosterDeck;
