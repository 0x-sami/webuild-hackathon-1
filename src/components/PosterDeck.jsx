import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import gsap from "gsap";
import { reducedMotion } from "../lib/motion";
import DeckControl, { Stamps } from "./DeckControl";
import Poster, { FACE, FILLED } from "./Poster";

const START = 8;
const FLICK = 0.55;
const DONE_MS = 1000;
const HINT_SEEN = "clubhub.deck-hint";
const END = "end";
const KEYS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
// The neighbours are fanned out behind the front card, so there is visibly something on either side.
const POSES = {
	front: { x: 0, y: 0, xPercent: 0, rotation: 0, scale: 1, opacity: 1 },
	next: { x: 0, y: 0, xPercent: 9, rotation: 4, scale: 0.94, opacity: 1 },
	previous: { x: 0, y: 0, xPercent: -9, rotation: -4, scale: 0.94, opacity: 1 },
};
const DEPTH = { front: 20, next: 10, previous: 5 };

const sideways = (side) => side === "left" || side === "right";
const sideOf = (axis, value) => (axis === "x" ? (value < 0 ? "left" : "right") : (value < 0 ? "up" : "down"));

const hintSeen = () => { try { return localStorage.getItem(HINT_SEEN) !== null; } catch { return true; } };
const markHintSeen = () => { try { localStorage.setItem(HINT_SEEN, "yes"); } catch { /* Shown again next time. */ } };

// A hand of cards. Left and right browse and never run out; up says yes, down says no.
function PosterDeck({ posters, currentId, empty, paused, onBrowse, onChoice, onDetails, canEdit, onEdit, onCreate, onRestart })
{
	const root = useRef(null);
	const layers = useRef(new Map());
	const controls = useRef({});
	const tint = useRef(null);
	const drag = useRef(null);
	const dragged = useRef(false);
	const throwing = useRef(null);
	const hint = useRef(null);
	// Which way a card left, so that undoing brings it back from there.
	const thrown = useRef(new Map());
	const wheelAt = useRef(0);
	const [done, setDone] = useState(null);
	// With only two cards the other one is on both sides, so it lies where it was last sent.
	const [sentTo, setSentTo] = useState(null);

	const at = Math.max(0, posters.findIndex((poster) => poster.id === currentId));
	const front = posters[at]?.id ?? END;
	const next = posters.length > 1 ? posters[(at + 1) % posters.length].id : null;
	const previous = posters.length > 1 ? posters[(at - 1 + posters.length) % posters.length].id : null;
	const roleOf = (id) => (id === front ? "front" : id === next && !(next === previous && sentTo === "left") ? "next" : "previous");

	const canGo = (side) => front !== END && (!sideways(side) || posters.length > 1);
	const beneath = (side) => (side === "right" ? previous : next);
	// How far a card is pulled before letting go counts.
	const limit = (axis) =>
	{
		const { offsetWidth, offsetHeight } = layers.current.get(front);
		return axis === "x" ? Math.min(130, offsetWidth * 0.28) : Math.min(120, offsetHeight * 0.22);
	};

	// Shows how far the pull is: on the hint, as a stamp on the card, and in the colour of the table.
	const fill = (side, pull) =>
	{
		const mark = (el, amount) =>
		{
			el.style.setProperty("--pull", amount.toFixed(3));
			el.toggleAttribute("data-active", amount > 0);
			el.toggleAttribute("data-armed", amount >= 1);
		};
		if (pull >= 1 && drag.current && !controls.current[side]?.hasAttribute("data-armed")) navigator.vibrate?.(12);
		Object.entries(controls.current).forEach(([id, el]) => { if (el) mark(el, id === side ? pull : 0); });
		layers.current.get(front)?.querySelectorAll("[data-stamp]").forEach((el) => mark(el, el.dataset.stamp === side ? pull : 0));
		root.current.toggleAttribute("data-pulling", pull > 0.05);
		tint.current.style.opacity = side === "up" ? pull * 0.55 : 0;
	};

	// Puts the front card `value` pixels along `axis`. The card behind comes forward and the matching
	// control fills up at the same rate.
	const apply = ({ axis, value, grip = 0, spin = 0 }) =>
	{
		const el = layers.current.get(front);
		const side = sideOf(axis, value);
		const free = canGo(side);
		const shift = free ? value : value * 0.15;
		const pull = free ? Math.min(1, Math.abs(value) / limit(axis)) : 0;
		gsap.set(el, {
			x: axis === "x" ? shift : 0,
			y: axis === "y" ? shift : 0,
			rotation: spin + (axis === "x" ? (shift / el.offsetWidth) * 9 : (shift / el.offsetHeight) * 7 * grip),
		});
		[next, previous].forEach((id) =>
		{
			if (id === null || (next === previous && id !== beneath(side))) return;
			const pose = POSES[roleOf(id)];
			const part = id === beneath(side) ? pull * 0.6 : 0;
			gsap.set(layers.current.get(id), {
				// The card that comes next lies on top of the other one, whichever side it is on.
				zIndex: id === beneath(side) ? DEPTH.next : DEPTH.previous,
				xPercent: pose.xPercent * (1 - part),
				rotation: pose.rotation * (1 - part),
				scale: pose.scale + (1 - pose.scale) * part,
			});
		});
		fill(side, pull);
	};

	// Every card springs from wherever it is to its place in the hand.
	const arrange = () => layers.current.forEach((el, id) =>
	{
		const role = roleOf(id);
		gsap.to(el, { ...POSES[role], duration: reducedMotion() ? 0 : 0.6, ease: role === "front" ? "back.out(1.5)" : "power3.out", overwrite: true });
	});

	useLayoutEffect(() =>
	{
		throwing.current = null;
		drag.current = null;
		fill(null, 0);
		layers.current.forEach((el, id) =>
		{
			const role = roleOf(id);
			el.inert = role !== "front";
			el.style.zIndex = DEPTH[role];
			el.toggleAttribute("data-asleep", role !== "front");
			if (el.dataset.placed) return;
			el.dataset.placed = "yes";
			const from = thrown.current.get(id);
			if (role === "front" && from) gsap.set(el, { y: (from === "up" ? -1 : 1) * innerHeight, rotation: from === "up" ? 0 : 12 });
			else if (role === "front") el.dataset.stage = "enter";
			else gsap.set(el, { scale: 0.88, opacity: 0 });
			thrown.current.delete(id);
		});
		arrange();
	}, [front, next, previous]);

	const stopHint = () =>
	{
		if (!hint.current) return;
		hint.current.kill();
		hint.current = null;
		// Logging out removes the deck while the hint may still be playing.
		if (!root.current) return;
		arrange();
		fill(null, 0);
	};

	// Sends the card off and hands over to the next one. Sideways it only has to clear the others, since
	// it goes back behind them; up and down it leaves the screen.
	const send = (side, state, fromDrag) =>
	{
		const poster = posters[at];
		const target = beneath(side);
		const { offsetWidth } = layers.current.get(front);
		const commit = () =>
		{
			throwing.current = null;
			markHintSeen();
			if (!sideways(side)) thrown.current.set(front, side);
			// flushSync, so the next card is in charge before any other input is handled.
			flushSync(() =>
			{
				setDone({ side, n: performance.now() });
				if (sideways(side))
				{
					setSentTo(side);
					onBrowse(target);
				}
				else onChoice(poster, side === "up", target);
			});
		};
		if (reducedMotion()) return commit();
		const sign = side === "left" || side === "up" ? -1 : 1;
		throwing.current = gsap.timeline({ onUpdate: () => apply(state), onComplete: commit });
		// A button press first pulls the card as far as a hand would, so the stamp gets its moment.
		if (!sideways(side) && !fromDrag) throwing.current.to(state, { value: sign * limit("y"), duration: 0.2, ease: "power2.out" }).to({}, { duration: 0.16 });
		throwing.current.to(state, {
			value: sign * (sideways(side) ? offsetWidth * 0.8 : innerHeight),
			spin: side === "down" ? 14 : 0,
			duration: sideways(side) ? 0.2 : 0.32,
			ease: sideways(side) ? "power2.out" : "power2.in",
		});
	};

	const go = (side) =>
	{
		if (drag.current || !canGo(side)) return;
		send(side, { axis: sideways(side) ? "x" : "y", value: 0, spin: 0 }, false);
	};

	// New input never waits: whatever is moving jumps to its end and the input goes on from there.
	const settle = () =>
	{
		stopHint();
		throwing.current?.progress(1);
		layers.current.forEach((el) => gsap.getTweensOf(el).forEach((tween) => tween.progress(1)));
	};

	const latestGo = useRef(go);
	useLayoutEffect(() => { latestGo.current = go; });
	const move = (side) =>
	{
		settle();
		latestGo.current(side);
	};
	const latest = useRef({});
	useLayoutEffect(() => { latest.current = { move, apply, arrange, fill, limit, stopHint }; });

	useEffect(() =>
	{
		if (!done) return;
		const timer = setTimeout(() => setDone(null), DONE_MS);
		return () => clearTimeout(timer);
	}, [done]);

	useEffect(() =>
	{
		if (paused) return;
		const onKey = (e) =>
		{
			const side = KEYS[e.key];
			if (!side || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.("input, textarea, dialog, [data-chat]")) return;
			e.preventDefault();
			latest.current.move(side);
		};
		addEventListener("keydown", onKey);
		return () => removeEventListener("keydown", onKey);
	}, [paused]);

	// The first time, the card shows its own moves: a nudge up, down and sideways. Any input stops it.
	const hasCards = front !== END;
	useEffect(() =>
	{
		if (paused || !hasCards || hintSeen() || reducedMotion()) return;
		const state = { axis: "y", value: 0 };
		const nudge = (timeline, axis, share) => timeline
			.set(state, { axis, value: 0 })
			.to(state, { value: () => share * latest.current.limit(axis), duration: 0.5, ease: "power2.out" })
			.to(state, { value: 0, duration: 0.5, ease: "back.out(2)" }, "+=0.25");
		const timeline = gsap.timeline({
			delay: 1.4,
			onUpdate: () => { if (timeline.time() > 0) latest.current.apply(state); },
			onComplete: () =>
			{
				hint.current = null;
				markHintSeen();
				latest.current.arrange();
				latest.current.fill(null, 0);
			},
		});
		nudge(timeline, "y", -0.8);
		nudge(timeline, "y", 0.8);
		nudge(timeline, "x", -0.8);
		hint.current = timeline;
		return () => latest.current.stopHint();
	}, [paused, hasCards]);

	const onPointerDown = (e) =>
	{
		dragged.current = false;
		if (drag.current || !e.isPrimary || e.button !== 0) return;
		settle();
		drag.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, axis: null, value: 0 };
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
			const box = layers.current.get(front).getBoundingClientRect();
			// A finger pulling down from above the cards refreshes the app instead.
			if (e.pointerType === "touch" && state.axis === "y" && dy > 0 && state.y < box.top)
			{
				drag.current = null;
				return;
			}
			// Held by a side, the card tilts as it is lifted.
			state.grip = gsap.utils.clamp(-1, 1, ((state.x - box.left) / box.width - 0.5) * -2);
			dragged.current = true;
			root.current.setPointerCapture(e.pointerId);
		}
		state.value = state.axis === "x" ? dx : dy;
		apply(state);
	};

	const onPointerEnd = (e) =>
	{
		const state = drag.current;
		if (!state || e.pointerId !== state.pointer) return;
		if (!state.axis)
		{
			drag.current = null;
			return;
		}
		const moved = Math.abs(state.value);
		const side = sideOf(state.axis, state.value);
		const flicked = moved > 30 && moved / Math.max(1, e.timeStamp - state.time) > FLICK;
		drag.current = null;
		if (e.type === "pointerup" && canGo(side) && (moved >= limit(state.axis) || flicked)) return send(side, { spin: 0, ...state }, true);
		arrange();
		fill(null, 0);
	};

	// One flick of a wheel or trackpad is one card; the tail of the gesture is ignored.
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

	const control = (side) => ({
		side,
		ref: (el) => { controls.current[side] = el; },
		done: done?.side === side ? done.n : undefined,
		onClick: () => move(side),
		disabled: !canGo(side),
	});
	const shown = [front, next, previous];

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
			className="deck isolate absolute inset-0 touch-none overflow-hidden bg-(--bg)"
		>
			<div ref={tint} className="absolute inset-0 bg-(--card) opacity-0 transition-opacity duration-300" />
			<header className="pointer-events-none absolute inset-x-0 top-0 flex h-17 items-center px-4 wide:px-8">
				<p className="flex items-center gap-2 short:hidden"><img src="/Logo.png" alt="" draggable="false" className="size-10 brightness-105 mix-blend-multiply" /><span className="app-name display hidden text-3xl wide:block">Spark</span></p>
			</header>

			{front !== END && <DeckControl {...control("up")} className="deck-up" />}
			<div className="deck-cards relative">
				{posters.length > 1 && <p className="pointer-events-none absolute bottom-full left-1 mb-3 flex h-11 items-center gap-1 text-sm font-medium tabular-nums"><span key={at} className="tick inline-block font-semibold">{at + 1}</span><span className="text-(--soft-ink)">of {posters.length}</span></p>}
				{posters.map((poster) => shown.includes(poster.id) && (
					<div key={poster.id} ref={layer(poster.id)} className="absolute inset-0">
						<Poster poster={poster} canEdit={canEdit(poster)} onDetails={() => onDetails(poster)} onEdit={() => onEdit(poster)} />
						<Stamps />
					</div>
				))}
				{front === END && (
					<div key={END} ref={layer(END)} className="absolute inset-0">
						<article className={`${FACE} items-start justify-end bg-(--surface-high)! p-6`}>
							<h2 className="display text-4xl"><span className="title-words whitespace-normal!">{empty ? onCreate ? "Make the first poster" : "Nothing planned yet" : "You're all caught up"}</span></h2>
							<p className="mt-3 text-lg leading-snug text-(--soft-ink)">
								{empty ? onCreate ? "Add a photo, pick a shape and a colour, and tell people when to come." : "New events show up here." : "You've been through every poster. Your tickets are under Tickets, in the bar below."}
							</p>
							{(!empty || onCreate) && <button type="button" onClick={empty ? onCreate : onRestart} className={`${FILLED} mt-6`}>{empty ? "Create a poster" : "Look again"}</button>}
						</article>
					</div>
				)}
			</div>
			{front !== END && (
				<>
					<DeckControl {...control("right")} className="deck-right" />
					<DeckControl {...control("down")} className="deck-down" />
					<DeckControl {...control("left")} className="deck-left" />
				</>
			)}
		</div>
	);
}

export default PosterDeck;
