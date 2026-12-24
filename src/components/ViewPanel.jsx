import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { reducedMotion } from "../lib/motion";
import PullToRefresh from "./PullToRefresh";

// A full-screen section that slides up over the posters. Turning back halfway is fine: it simply
// continues from wherever it is.
function ViewPanel({ open, label, children })
{
	const panel = useRef(null);
	const [mounted, setMounted] = useState(open);
	if (open && !mounted) setMounted(true);

	useLayoutEffect(() =>
	{
		if (!mounted) return;
		const el = panel.current;
		if (!el.dataset.placed)
		{
			el.dataset.placed = "yes";
			gsap.set(el, { yPercent: 100 });
		}
		const tween = gsap.to(el,
		{
			yPercent: open ? 0 : 100,
			duration: reducedMotion() ? 0 : 0.55,
			ease: "expo.out",
			onComplete: () => { if (!open) setMounted(false); },
		});
		return () => tween.kill();
	}, [open, mounted]);

	if (!mounted) return null;
	return (
		<section ref={panel} aria-label={label} inert={!open} className="absolute inset-0 z-20 overflow-y-auto overscroll-contain bg-(--bg) text-(--ink)">
			<PullToRefresh scroller={panel} />
			{children}
		</section>
	);
}

export default ViewPanel;
